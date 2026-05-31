import fs from 'fs-extra'
import path from 'path'
import os from 'os'
import { shell } from 'electron'
import { execSync } from 'child_process'
import { FileItem, DirectoryNode, FileOperationResult, DiskInfo } from '../../shared/types'
import { DatabaseService } from './DatabaseService'

const C_DRIVE_GUARD_MSG = '系统盘(C:)为只读保护模式，禁止执行写操作'

function isSystemDrive(filePath: string): boolean {
  if (!filePath) return false
  const normalized = filePath.replace(/\\/g, '/')
  return /^[cC]:(\/|$)/.test(normalized)
}

function guardSystemDrive(filePath: string): FileOperationResult | null {
  if (isSystemDrive(filePath)) {
    return { success: false, message: C_DRIVE_GUARD_MSG }
  }
  return null
}

interface BatchEntry {
  full_path: string
  name: string
  parent_path: string
  disk: string
  is_dir: number
  extension: string | null
  size: number
  last_modified: number
  last_scan_time: string
}

function execPowerShell(script: string): Buffer {
  const encoded = Buffer.from(script, 'utf16le').toString('base64')
  return execSync(`powershell -NoProfile -NonInteractive -EncodedCommand ${encoded}`, {
    encoding: 'buffer',
    timeout: 15000,
  })
}

function writePowershellJson(script: string, tmpFile: string): void {
  const fullScript = script + ` | ConvertTo-Json -Compress | Out-File -Encoding UTF8 -FilePath '${tmpFile.replace(/\\/g, '/')}'`
  execPowerShell(fullScript)
}

export class FileService {
  private dirCache = new Map<string, { items: FileItem[]; timestamp: number }>()
  private readonly CACHE_TTL = 30000

  private treeCache = new Map<string, { data: DirectoryNode; timestamp: number }>()
  private readonly TREE_CACHE_TTL = 60000

  private deepTreeCache = new Map<string, { data: any; timestamp: number }>()
  private readonly DEEP_TREE_CACHE_TTL = 30000

  private preloadQueue = new Set<string>()
  private readonly PRELOAD_CONCURRENCY = 2

  private readonly MAX_SCAN_DEPTH = 5
  private readonly BATCH_FLUSH_SIZE = 500

  private readonly IGNORE_DIRS = new Set([
    'node_modules', '.git', '.svn', '.hg',
    '$RECYCLE.BIN', 'System Volume Information', '$WinREAgent',
    '.cache', '__pycache__', '.next', '.nuxt', '.yarn',
    'build', 'dist', '.turbo', '.parcel-cache',
  ])

  constructor(private db?: DatabaseService) {}

  private getCached(dirPath: string, showHidden?: boolean): FileItem[] | null {
    const key = `${dirPath}::showHidden=${showHidden ?? false}`
    const cached = this.dirCache.get(key)
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      return cached.items
    }
    this.dirCache.delete(key)
    return null
  }

  private setCache(dirPath: string, showHidden: boolean, items: FileItem[]): void {
    const key = `${dirPath}::showHidden=${showHidden}`
    if (this.dirCache.size > 500) {
      const oldest = this.dirCache.entries().next().value
      if (oldest) this.dirCache.delete(oldest[0])
    }
    this.dirCache.set(key, { items, timestamp: Date.now() })
  }

  private getCachedTree(dirPath: string): DirectoryNode | null {
    const cached = this.treeCache.get(dirPath)
    if (cached && Date.now() - cached.timestamp < this.TREE_CACHE_TTL) {
      return cached.data
    }
    this.treeCache.delete(dirPath)
    return null
  }

  private setCachedTree(dirPath: string, data: DirectoryNode): void {
    if (this.treeCache.size > 200) {
      const oldest = this.treeCache.entries().next().value
      if (oldest) this.treeCache.delete(oldest[0])
    }
    this.treeCache.set(dirPath, { data, timestamp: Date.now() })
  }

  private getCachedDeepTree(dirPath: string, showHidden: boolean, showFiles: boolean): any | null {
    const key = `${dirPath}::hidden=${showHidden}::files=${showFiles}`
    const cached = this.deepTreeCache.get(key)
    if (cached && Date.now() - cached.timestamp < this.DEEP_TREE_CACHE_TTL) {
      return cached.data
    }
    this.deepTreeCache.delete(key)
    return null
  }

  private setCachedDeepTree(dirPath: string, showHidden: boolean, showFiles: boolean, data: any): void {
    const key = `${dirPath}::hidden=${showHidden}::files=${showFiles}`
    if (this.deepTreeCache.size > 100) {
      const oldest = this.deepTreeCache.entries().next().value
      if (oldest) this.deepTreeCache.delete(oldest[0])
    }
    this.deepTreeCache.set(key, { data, timestamp: Date.now() })
  }

  invalidateCache(dirPath?: string): void {
    if (dirPath) {
      this.dirCache.delete(dirPath)
      this.treeCache.delete(dirPath)
      this.folderSizeCache.delete(dirPath)
      for (const key of this.dirCache.keys()) {
        if (key === dirPath || key.startsWith(dirPath + '::')) this.dirCache.delete(key)
      }
      for (const key of this.treeCache.keys()) {
        if (key.startsWith(dirPath)) this.treeCache.delete(key)
      }
      for (const key of this.folderSizeCache.keys()) {
        if (key.startsWith(dirPath)) this.folderSizeCache.delete(key)
      }
      for (const key of this.deepTreeCache.keys()) {
        if (key.startsWith(dirPath)) this.deepTreeCache.delete(key)
      }
    } else {
      this.dirCache.clear()
      this.treeCache.clear()
      this.folderSizeCache.clear()
      this.deepTreeCache.clear()
    }
  }

  async readDirectory(dirPath: string, showHidden: boolean = false): Promise<FileItem[]> {
    const cached = this.getCached(dirPath, showHidden)
    if (cached) return cached

    let items: string[] = []
    try {
      items = await fs.readdir(dirPath)
    } catch {
      return []
    }

    const filteredItems: string[] = []
    for (const item of items) {
      if (this.IGNORE_DIRS.has(item)) continue
      filteredItems.push(item)
    }

    const fileItems: FileItem[] = []

    const windowsAttrs = process.platform === 'win32'
      ? await this.getWindowsAttributes(dirPath)
      : new Map<string, { isHidden: boolean; isSystem: boolean }>()

    for (const item of filteredItems) {
      try {
        const fullPath = path.join(dirPath, item)
        const stat = await fs.stat(fullPath)
        const isDirectory = stat.isDirectory()
        const attrs = windowsAttrs.get(item) || { isHidden: false, isSystem: false }
        fileItems.push({
          name: item,
          path: fullPath,
          size: stat.size,
          isDirectory,
          modifiedAt: stat.mtime.toISOString(),
          createdAt: stat.birthtime.toISOString(),
          extension: isDirectory ? '' : path.extname(item).toLowerCase(),
          tags: [],
          hasSubDirectories: false,
          isHidden: attrs.isHidden,
          isSystem: attrs.isSystem,
        })
      } catch {
        continue
      }
    }

    const result = showHidden ? fileItems : fileItems.filter((item) => !item.isHidden && !item.isSystem)

    if (this.db) {
      const folderPaths = result.filter((f) => f.isDirectory).map((f) => f.path)
      if (folderPaths.length > 0) {
        const dbSizes = this.db.getFolderSizes(folderPaths)
        for (const item of result) {
          if (item.isDirectory && dbSizes[item.path] !== undefined) {
            item.size = dbSizes[item.path]
          }
        }
      }
    }

    this.setCache(dirPath, showHidden, result)
    return result
  }

  async readDirectoryPage(dirPath: string, offset: number, limit: number, showHidden: boolean = false): Promise<{ items: FileItem[]; total: number }> {
    const allItems = await this.readDirectory(dirPath, showHidden)
    const pageItems = allItems.slice(offset, offset + limit)
    return { items: pageItems, total: allItems.length }
  }

  private async getWindowsAttributes(dirPath: string): Promise<Map<string, { isHidden: boolean; isSystem: boolean }>> {
    const result = new Map<string, { isHidden: boolean; isSystem: boolean }>()
    try {
      const tmpFile = path.join(os.tmpdir(), `attrs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.json`)
      const psPath = dirPath.replace(/\\/g, '/')
      const script = `
$items = Get-ChildItem -Path '${psPath}' -Force -ErrorAction SilentlyContinue | Select-Object Name, Attributes
$result = $items | ForEach-Object {
  [PSCustomObject]@{
    Name = $_.Name
    IsHidden = [bool]($_.Attributes -band [System.IO.FileAttributes]::Hidden)
    IsSystem = [bool]($_.Attributes -band [System.IO.FileAttributes]::System)
  }
}
$result`
      writePowershellJson(script, tmpFile)
      if (fs.existsSync(tmpFile)) {
        const content = fs.readFileSync(tmpFile, 'utf-8').trim()
        fs.unlinkSync(tmpFile)
        if (content) {
          const attrs = JSON.parse(content)
          const items = Array.isArray(attrs) ? attrs : [attrs]
          for (const attr of items) {
            if (attr.Name) {
              result.set(attr.Name, { isHidden: !!attr.IsHidden, isSystem: !!attr.IsSystem })
            }
          }
        }
      }
    } catch (e) {
      console.error('[FileService] getWindowsAttributes failed:', e)
    }
    return result
  }

  async getDirectoryTree(dirPath: string): Promise<DirectoryNode> {
    const stat = await fs.stat(dirPath)
    const name = path.basename(dirPath) || dirPath

    const node: DirectoryNode = {
      name,
      path: dirPath,
      children: [],
      isDirectory: stat.isDirectory(),
      size: 0,
      fileCount: 0,
      folderCount: 0,
    }

    if (stat.isDirectory()) {
      try {
        const items = await fs.readdir(dirPath)
        for (const item of items) {
          const childPath = path.join(dirPath, item)
          const childNode = await this.getDirectoryTree(childPath)
          node.children.push(childNode)
          node.size += childNode.size
          node.fileCount += childNode.fileCount
          node.folderCount += childNode.folderCount
        }
        node.folderCount += 1
      } catch {
        node.folderCount += 1
      }
    } else {
      node.size = stat.size
      node.fileCount = 1
    }

    return node
  }

  async getDirectoryTreeShallow(dirPath: string, showHidden: boolean = false): Promise<DirectoryNode> {
    const cached = this.getCachedTree(dirPath)
    if (cached) return cached

    const stat = await fs.stat(dirPath)
    const name = path.basename(dirPath) || dirPath

    const node: DirectoryNode = {
      name,
      path: dirPath,
      children: [],
      isDirectory: stat.isDirectory(),
      size: stat.isDirectory() ? 0 : stat.size,
      fileCount: stat.isDirectory() ? 0 : 1,
      folderCount: 0,
    }

    if (stat.isDirectory()) {
      try {
        const allItems = await fs.readdir(dirPath)
        const items = allItems.filter((item) => !this.IGNORE_DIRS.has(item))
        const windowsAttrs = process.platform === 'win32'
          ? await this.getWindowsAttributes(dirPath)
          : new Map<string, { isHidden: boolean; isSystem: boolean }>()
        let count = 0
        for (const item of items) {
          if (count >= 200) break
          const childPath = path.join(dirPath, item)
          try {
            const childStat = await fs.stat(childPath)
            const attrs = windowsAttrs.get(item) || { isHidden: false, isSystem: false }
            if (!showHidden && (attrs.isHidden || attrs.isSystem)) continue
            const childNode: DirectoryNode = {
              name: item,
              path: childPath,
              children: [],
              isDirectory: childStat.isDirectory(),
              size: childStat.size,
              fileCount: childStat.isDirectory() ? 0 : 1,
              folderCount: 0,
              isHidden: attrs.isHidden,
              isSystem: attrs.isSystem,
            }
            if (childStat.isDirectory()) {
              childNode.size = await this.getDirectorySize(childPath, 0, 3)
              childNode.folderCount = 1
            }
            node.children.push(childNode)
            node.size += childNode.size
            if (childStat.isDirectory()) {
              node.folderCount += 1
            } else {
              node.fileCount += 1
            }
            count++
          } catch {
            continue
          }
        }
      } catch {
        // ignore
      }
    }

    this.setCachedTree(dirPath, node)
    return node
  }

  async preloadTreeData(dirPaths: string[]): Promise<void> {
    const pathsToLoad = dirPaths.filter((p) => {
      if (this.preloadQueue.has(p)) return false
      if (this.getCachedTree(p)) return false
      return true
    })

    if (pathsToLoad.length === 0) return

    for (const p of pathsToLoad) {
      this.preloadQueue.add(p)
    }

    const chunks: string[][] = []
    for (let i = 0; i < pathsToLoad.length; i += this.PRELOAD_CONCURRENCY) {
      chunks.push(pathsToLoad.slice(i, i + this.PRELOAD_CONCURRENCY))
    }

    for (const chunk of chunks) {
      await Promise.allSettled(
        chunk.map(async (p) => {
          try {
            await this.getDirectoryTreeShallow(p)
          } catch (e) {
            console.error(`[FileService] preload failed for ${p}:`, e)
          } finally {
            this.preloadQueue.delete(p)
          }
        })
      )
    }
  }

  private async getDirectorySize(dirPath: string, depth: number, maxDepth: number): Promise<number> {
    if (depth > maxDepth) return 0
    try {
      const items = await fs.readdir(dirPath)
      const filtered = items.filter((item) => !this.IGNORE_DIRS.has(item))

      const stats = await Promise.allSettled(
        filtered.map((item) => fs.stat(path.join(dirPath, item)))
      )

      const results = await Promise.allSettled(
        stats.map(async (result, i) => {
          if (result.status === 'rejected') return 0
          const stat = result.value
          if (stat.isDirectory()) {
            return this.getDirectorySize(path.join(dirPath, filtered[i]), depth + 1, maxDepth)
          }
          return stat.size
        })
      )

      return results.reduce((sum, r) => sum + (r.status === 'fulfilled' ? r.value : 0), 0)
    } catch {
      return 0
    }
  }

  private folderSizeCache = new Map<string, { size: number; timestamp: number }>()
  private readonly FOLDER_SIZE_TTL = 120_000

  async calculateFolderSizes(dirPaths: string[]): Promise<Record<string, number>> {
    const result: Record<string, number> = {}
    const now = Date.now()
    const toCompute: string[] = []

    for (const dirPath of dirPaths) {
      const cached = this.folderSizeCache.get(dirPath)
      if (cached && now - cached.timestamp < this.FOLDER_SIZE_TTL) {
        result[dirPath] = cached.size
      } else {
        toCompute.push(dirPath)
      }
    }

    const CONCURRENCY = 5
    for (let i = 0; i < toCompute.length; i += CONCURRENCY) {
      const batch = toCompute.slice(i, i + CONCURRENCY)
      const promises = batch.map(async (dirPath) => {
        let size = 0
        try {
          const stat = await fs.stat(dirPath)
          if (stat.isDirectory()) {
            size = await this.getDirectorySize(dirPath, 0, 5)
          } else {
            size = stat.size
          }
        } catch {
          size = 0
        }
        this.folderSizeCache.set(dirPath, { size, timestamp: now })
        result[dirPath] = size
      })
      await Promise.all(promises)
    }

    return result
  }

  private async scanDirRecursive(
    dirPath: string, disk: string, depth: number,
    batchBuffer: BatchEntry[], historyBatch: any[],
    scanTime: string, batchId: string,
    stats: { totalItems: number; scannedItems: number }
  ): Promise<number> {
    if (depth > this.MAX_SCAN_DEPTH) return 0

    let dirSize = 0
    try {
      const items = await fs.readdir(dirPath)
      const filtered = items.filter((item) => !this.IGNORE_DIRS.has(item))

      const entries = await Promise.allSettled(
        filtered.map(async (item) => {
          const fullPath = path.join(dirPath, item)
          try {
            const stat = await fs.stat(fullPath)
            return { item, fullPath, stat }
          } catch {
            return null
          }
        })
      )

      const validEntries = entries.filter((e) => e.status === 'fulfilled' && e.value !== null) as PromiseFulfilledResult<{ item: string; fullPath: string; stat: any }>[]

      for (const entry of validEntries) {
        const { item, fullPath, stat } = entry.value
        stats.totalItems++

        const isDir = stat.isDirectory()
        const ext = isDir ? null : path.extname(item).toLowerCase()
        const parentPath = path.dirname(fullPath)
        const lastModified = Math.floor(stat.mtimeMs)

        let itemSize = stat.size

        if (isDir && depth < this.MAX_SCAN_DEPTH) {
          itemSize = await this.scanDirRecursive(fullPath, disk, depth + 1, batchBuffer, historyBatch, scanTime, batchId, stats)
        }

        dirSize += itemSize

        const entryRec: BatchEntry = {
          full_path: fullPath,
          name: item,
          parent_path: parentPath,
          disk,
          is_dir: isDir ? 1 : 0,
          extension: ext,
          size: itemSize,
          last_modified: lastModified,
          last_scan_time: scanTime,
        }
        batchBuffer.push(entryRec)

        historyBatch.push({
          full_path: fullPath,
          name: item,
          parent_path: parentPath,
          disk,
          is_dir: isDir ? 1 : 0,
          extension: ext,
          size: itemSize,
          scan_time: scanTime,
          batch_id: batchId,
        })

        stats.scannedItems++

        if (batchBuffer.length >= this.BATCH_FLUSH_SIZE && this.db) {
          this.db.batchUpsertFileRecords(batchBuffer.splice(0))
          this.db.insertSizeHistory(historyBatch.splice(0))
        }
      }
    } catch {
      return 0
    }

    return dirSize
  }

  private async scanSingleLevel(dirPath: string, diskRoot: string, scanTime: string): Promise<BatchEntry[]> {
    const batch: BatchEntry[] = []
    const dirPaths: string[] = []
    const entriesList: { item: string; fullPath: string; stat: any }[] = []
    try {
      const items = await fs.readdir(dirPath)
      const filtered = items.filter((item) => !this.IGNORE_DIRS.has(item))
      const results = await Promise.allSettled(
        filtered.map(async (item) => {
          const fullPath = path.join(dirPath, item)
          try {
            const stat = await fs.stat(fullPath)
            return { item, fullPath, stat }
          } catch {
            return null
          }
        })
      )
      for (const entry of results) {
        if (entry.status !== 'fulfilled' || !entry.value) continue
        entriesList.push(entry.value)
        if (entry.value.stat.isDirectory()) {
          dirPaths.push(entry.value.fullPath)
        }
      }
    } catch {
      return batch
    }

    let existingSizes: Record<string, number> = {}
    if (dirPaths.length > 0 && this.db) {
      existingSizes = this.db.getFolderSizes(dirPaths)
    }

    for (const { item, fullPath, stat } of entriesList) {
      const isDir = stat.isDirectory()
      const existingSize = existingSizes[fullPath]
      batch.push({
        full_path: fullPath,
        name: item,
        parent_path: path.dirname(fullPath),
        disk: diskRoot,
        is_dir: isDir ? 1 : 0,
        extension: isDir ? null : path.extname(item).toLowerCase(),
        size: isDir ? (existingSize !== undefined ? existingSize : 0) : stat.size,
        last_modified: Math.floor(stat.mtimeMs),
        last_scan_time: scanTime,
      })
    }
    return batch
  }

  async onDemandScan(dirPath: string): Promise<void> {
    if (!this.db) return
    const scanTime = new Date().toISOString().slice(0, 16)
    const batch = await this.scanSingleLevel(dirPath, path.parse(dirPath).root.replace(/\\/g, ''), scanTime)
    if (batch.length > 0) {
      this.db.batchUpsertFileRecords(batch)
      const historyBatch = batch.map((b) => ({
        full_path: b.full_path,
        name: b.name,
        parent_path: b.parent_path,
        disk: b.disk,
        is_dir: b.is_dir,
        extension: b.extension,
        size: b.size,
        scan_time: b.last_scan_time,
        batch_id: `ondemand_${Date.now()}`,
      }))
      this.db.insertSizeHistory(historyBatch)
    }
    this.invalidateCache(dirPath)
  }

  private async performFullScan(disks: DiskInfo[], onProgress: (progress: {
    phase: 'detecting' | 'scanning' | 'complete'
    currentDisk: string; currentDir: string; completed: number; total: number
    dirsCalculated: Record<string, number>
    diskName?: string; diskCompleted?: number; diskTotal?: number
  }) => void): Promise<void> {
    const scanTime = new Date().toISOString().slice(0, 16)
    const batchId = `full_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const dirsCalculated: Record<string, number> = {}

    for (let d = 0; d < disks.length; d++) {
      const disk = disks[d]
      const diskRoot = disk.path.replace(/\\$/, '')
      const diskLabel = disk.name

      let diskDirs: { path: string }[] = []
      try {
        const items = await fs.readdir(disk.path)
        const filtered = items.filter((item) => !this.IGNORE_DIRS.has(item))
        const stats = await Promise.allSettled(
          filtered.map((item) => fs.stat(path.join(disk.path, item)))
        )
        for (let i = 0; i < filtered.length; i++) {
          if (stats[i]?.status === 'fulfilled' && (stats[i] as PromiseFulfilledResult<any>).value.isDirectory()) {
            diskDirs.push({ path: path.join(disk.path, filtered[i]) })
          }
        }
      } catch { continue }

      if (diskDirs.length === 0) continue

      for (let j = 0; j < diskDirs.length; j++) {
        const entry = diskDirs[j]
        const batchBuffer: BatchEntry[] = []
        const historyBatch: any[] = []
        const stats = { totalItems: 0, scannedItems: 0 }

        let size = 0
        try {
          size = await this.scanDirRecursive(entry.path, diskRoot, 1, batchBuffer, historyBatch, scanTime, batchId, stats)
        } catch { size = 0 }

        let rootStat: any
        try { rootStat = await fs.stat(entry.path) } catch {}

        batchBuffer.push({
          full_path: entry.path,
          name: path.basename(entry.path),
          parent_path: path.dirname(entry.path),
          disk: diskRoot,
          is_dir: 1,
          extension: null,
          size,
          last_modified: rootStat ? Math.floor(rootStat.mtimeMs) : 0,
          last_scan_time: scanTime,
        })

        if (batchBuffer.length > 0 && this.db) {
          this.db.batchUpsertFileRecords(batchBuffer)
          this.db.insertSizeHistory(historyBatch)
        }

        dirsCalculated[entry.path] = size
        this.folderSizeCache.set(entry.path, { size, timestamp: Date.now() })

        onProgress({
          phase: 'scanning',
          currentDisk: diskLabel,
          currentDir: entry.path,
          completed: j + 1,
          total: diskDirs.length,
          dirsCalculated: { ...dirsCalculated },
          diskName: diskLabel,
          diskCompleted: d + 1,
          diskTotal: disks.length,
        })
      }
    }

    if (this.db) {
      for (const disk of disks) {
        try {
          this.invalidateCache(disk.path)
          const rootStat = await fs.stat(disk.path)
          this.db.upsertDiskScan(disk.path, Math.floor(rootStat.mtimeMs), scanTime)
        } catch { /* ignore */ }
      }
    }
  }

  private async performIncrementalScan(disks: DiskInfo[], onProgress: (progress: {
    phase: 'detecting' | 'scanning' | 'complete'; currentDisk: string; currentDir: string;
    completed: number; total: number; dirsCalculated: Record<string, number>
  }) => void): Promise<void> {
    const scanTime = new Date().toISOString().slice(0, 16)
    const dirsCalculated: Record<string, number> = {}
    const changedDisks: DiskInfo[] = []

    for (const disk of disks) {
      try {
        const rootStat = await fs.stat(disk.path)
        const currentMtime = Math.floor(rootStat.mtimeMs)
        const lastScan = this.db?.getDiskScan(disk.path)
        if (!lastScan || currentMtime > lastScan.root_mtime) {
          changedDisks.push(disk)
        }
      } catch { continue }
    }

    if (changedDisks.length === 0) {
      onProgress({
        phase: 'scanning', currentDisk: '', currentDir: '', completed: 0, total: 0, dirsCalculated: {},
      })
      return
    }

    for (let i = 0; i < changedDisks.length; i++) {
      const disk = changedDisks[i]
      try {
        const batch = await this.scanSingleLevel(disk.path, disk.path.replace(/\\$/, ''), scanTime)
        if (batch.length > 0 && this.db) {
          this.db.batchUpsertFileRecords(batch)
          const historyBatch = batch.map((b) => ({
            full_path: b.full_path,
            name: b.name,
            parent_path: b.parent_path,
            disk: b.disk,
            is_dir: b.is_dir,
            extension: b.extension,
            size: b.size,
            scan_time: b.last_scan_time,
            batch_id: `incr_${Date.now()}`,
          }))
          this.db.insertSizeHistory(historyBatch)
        }
        this.invalidateCache(disk.path)
        const rootStat = await fs.stat(disk.path)
        this.db?.upsertDiskScan(disk.path, Math.floor(rootStat.mtimeMs), scanTime)
      } catch { continue }

      dirsCalculated[disk.path] = 0
      onProgress({
        phase: 'scanning',
        currentDisk: disk.name,
        currentDir: disk.path,
        completed: i + 1,
        total: changedDisks.length,
        dirsCalculated: { ...dirsCalculated },
      })
    }
  }

  async buildDeepTree(dirPath: string, maxDepth: number, showHidden: boolean, showFiles: boolean = true): Promise<any> {
    const cached = maxDepth > 0 ? this.getCachedDeepTree(dirPath, showHidden, showFiles) : null
    if (cached) return cached

    const name = path.basename(dirPath) || dirPath
    const result: any = { name, path: dirPath, isDirectory: true, children: [] }

    try {
      const items = await fs.readdir(dirPath)
      const filtered = items.filter((item) => !this.IGNORE_DIRS.has(item))
      const windowsAttrs = process.platform === 'win32'
        ? await this.getWindowsAttributes(dirPath)
        : new Map<string, { isHidden: boolean; isSystem: boolean }>()
      let count = 0

      for (const item of filtered) {
        if (count >= 200) break
        const childPath = path.join(dirPath, item)
        try {
          const stat = await fs.stat(childPath)
          const attrs = windowsAttrs.get(item) || { isHidden: false, isSystem: false }
          if (!showHidden && (attrs.isHidden || attrs.isSystem)) continue
          count++

          if (stat.isDirectory()) {
            if (maxDepth > 0) {
              const childTree = await this.buildDeepTree(childPath, maxDepth - 1, showHidden, showFiles)
              result.children.push(childTree)
            }
          } else if (showFiles) {
            result.children.push({
              name: item,
              path: childPath,
              isDirectory: false,
              children: [],
            })
          }
        } catch {
          continue
        }
      }
    } catch {
      // ignore
    }

    if (maxDepth > 0) {
      this.setCachedDeepTree(dirPath, showHidden, showFiles, result)
    }
    return result
  }

  async startStartupSizeCalculation(
    onProgress: (progress: { phase: 'detecting' | 'scanning' | 'complete'; currentDisk: string; currentDir: string; completed: number; total: number; dirsCalculated: Record<string, number>; diskName?: string; diskCompleted?: number; diskTotal?: number }) => void
  ): Promise<void> {
    onProgress({
      phase: 'detecting',
      currentDisk: '',
      currentDir: '',
      completed: 0,
      total: 0,
      dirsCalculated: {},
    })

    const disks = await this.getDiskInfo()
    if (disks.length === 0) return

    const hasRecords = this.db && this.db.getRecordCount() > 0
    const hasRootEntries = this.db
      ? this.db.hasRootLevelEntries(disks.map((d) => d.path.replace(/\\$/, '') + '\\'))
      : false

    const needsFullScan = !hasRecords || !hasRootEntries

    if (needsFullScan) {
      await this.performFullScan(disks, onProgress)
    } else {
      await this.performIncrementalScan(disks, onProgress)
    }
  }

  async createFolder(parentPath: string, name: string): Promise<FileOperationResult> {
    if (!parentPath) return { success: false, message: '目标路径为空' }
    if (!name) return { success: false, message: '文件夹名称为空' }
    const guard = guardSystemDrive(parentPath)
    if (guard) return guard
    try {
      const newPath = path.join(parentPath, name)
      const exists = await fs.pathExists(newPath).catch(() => false)
      if (exists) {
        return { success: false, message: `文件夹 "${name}" 已存在` }
      }
      await fs.ensureDir(newPath)
      this.invalidateCache(parentPath)
      return { success: true, message: `文件夹 "${name}" 创建成功` }
    } catch (error) {
      console.error('[FileService] createFolder error:', parentPath, name, String(error))
      return { success: false, message: '创建文件夹失败', error: String(error) }
    }
  }

  async createFile(parentPath: string, name: string): Promise<FileOperationResult> {
    if (!parentPath) return { success: false, message: '目标路径为空' }
    if (!name) return { success: false, message: '文件名为空' }
    const guard = guardSystemDrive(parentPath)
    if (guard) return guard
    try {
      const newPath = path.join(parentPath, name)
      const exists = await fs.pathExists(newPath).catch(() => false)
      if (exists) {
        return { success: false, message: `文件 "${name}" 已存在` }
      }
      await fs.writeFile(newPath, '', 'utf-8')
      this.invalidateCache(parentPath)
      return { success: true, message: `文件 "${name}" 创建成功` }
    } catch (error) {
      console.error('[FileService] createFile error:', parentPath, name, String(error))
      return { success: false, message: '创建文件失败', error: String(error) }
    }
  }

  async deleteFile(filePath: string, permanent: boolean): Promise<FileOperationResult> {
    const guard = guardSystemDrive(filePath)
    if (guard) return guard
    try {
      const parentDir = path.dirname(filePath)
      if (permanent) {
        await fs.remove(filePath)
        this.invalidateCache(parentDir)
        return { success: true, message: '文件已永久删除' }
      } else {
        await shell.trashItem(filePath)
        this.invalidateCache(parentDir)
        return { success: true, message: '文件已移入回收站' }
      }
    } catch (error) {
      console.error('[FileService] deleteFile error:', filePath, String(error))
      return { success: false, message: '删除失败', error: String(error) }
    }
  }

  async renameFile(oldPath: string, newName: string): Promise<FileOperationResult> {
    const guard = guardSystemDrive(oldPath)
    if (guard) return guard
    try {
      const dir = path.dirname(oldPath)
      const newPath = path.join(dir, newName)
      if (await fs.pathExists(newPath)) {
        return { success: false, message: `目标名称 "${newName}" 已存在` }
      }
      await fs.rename(oldPath, newPath)
      this.invalidateCache(dir)
      return { success: true, message: '重命名成功' }
    } catch (error) {
      console.error('[FileService] renameFile error:', oldPath, String(error))
      return { success: false, message: '重命名失败', error: String(error) }
    }
  }

  async moveFile(sourcePath: string, destPath: string): Promise<FileOperationResult> {
    const guard = guardSystemDrive(sourcePath) || guardSystemDrive(destPath)
    if (guard) return guard
    try {
      if (await fs.pathExists(destPath)) {
        return { success: false, message: '目标位置已存在同名文件' }
      }
      await fs.move(sourcePath, destPath)
      this.invalidateCache(path.dirname(sourcePath))
      this.invalidateCache(path.dirname(destPath))
      return { success: true, message: '移动成功' }
    } catch (error) {
      console.error('[FileService] moveFile error:', sourcePath, String(error))
      return { success: false, message: '移动失败', error: String(error) }
    }
  }

  async openFile(filePath: string): Promise<FileOperationResult> {
    try {
      await shell.openPath(filePath)
      return { success: true, message: '文件已打开' }
    } catch (error) {
      return { success: false, message: '打开文件失败', error: String(error) }
    }
  }

  async openInExplorer(filePath: string): Promise<void> {
    await shell.showItemInFolder(filePath)
  }

  async getDiskInfo(): Promise<DiskInfo[]> {
    const disks: DiskInfo[] = []

    if (process.platform === 'win32') {
      try {
        const tmpFile = path.join(os.tmpdir(), `diskinfo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.json`)
        const script = `
$drives = [System.IO.DriveInfo]::GetDrives() | Where-Object { $_.IsReady }
$result = $drives | ForEach-Object {
  [PSCustomObject]@{
    DeviceID = $_.Name
    Description = if ($_.VolumeLabel) { $_.VolumeLabel } else { "本地磁盘" }
    Size = $_.TotalSize
    FreeSpace = $_.AvailableFreeSpace
    FileSystem = $_.DriveFormat
  }
}
$result | ConvertTo-Json -Compress | Out-File -Encoding UTF8 -FilePath '${tmpFile.replace(/\\/g, '/')}'
`
        execPowerShell(script)
        if (fs.existsSync(tmpFile)) {
          const content = fs.readFileSync(tmpFile, 'utf-8').trim()
          fs.unlinkSync(tmpFile)
          if (content) {
            const items = JSON.parse(content)
            const list = Array.isArray(items) ? items : [items]
            for (const item of list) {
              if (!item.DeviceID) continue
              const name = item.DeviceID.replace(/\\$/, '')
              const totalSize = parseInt(item.Size) || 0
              const freeSpace = parseInt(item.FreeSpace) || 0
              disks.push({
                name: `${(item.Description || '本地磁盘')} (${name})`,
                path: `${name}\\`,
                totalSize,
                usedSize: totalSize - freeSpace,
                availableSize: freeSpace,
                fileSystem: item.FileSystem || 'NTFS',
              })
            }
          }
        }
      } catch (e) {
        console.error('[FileService] .NET DriveInfo failed, using fs fallback:', e)
      }

      if (disks.length === 0) {
        for (let i = 65; i <= 90; i++) {
          const letter = String.fromCharCode(i)
          const root = `${letter}:\\`
          try {
            const stat = fs.statSync(root)
            if (stat.isDirectory()) {
              disks.push({
                name: `${letter}:\\`,
                path: root,
                totalSize: 0,
                usedSize: 0,
                availableSize: 0,
                fileSystem: 'NTFS',
              })
            }
          } catch {
            continue
          }
        }
      }
    } else {
      try {
        const { execSync } = require('child_process')
        const output = execSync('df -k /', { encoding: 'utf8' })
        const lines = output.split('\n')
        if (lines.length >= 2) {
          const parts = lines[1].trim().split(/\s+/)
          if (parts.length >= 4) {
            const totalSize = parseInt(parts[1]) * 1024
            const usedSize = parseInt(parts[2]) * 1024
            const availableSize = parseInt(parts[3]) * 1024
            disks.push({
              name: 'Macintosh HD',
              path: '/',
              totalSize,
              usedSize,
              availableSize,
              fileSystem: 'APFS',
            })
          }
        }
      } catch (e) {
        console.error('[FileService] df command failed:', e)
        disks.push({
          name: '/ (root)',
          path: '/',
          totalSize: 0,
          usedSize: 0,
          availableSize: 0,
          fileSystem: 'unknown',
        })
      }
    }

    return disks
  }
}
