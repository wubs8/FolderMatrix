import { parentPort, workerData } from 'worker_threads'
import fs from 'fs'
import path from 'path'

export interface WorkerScanRequest {
  dirPath: string
  maxDepth: number
  rootDir: string
}

export interface WorkerScanResult {
  path: string
  size: number
  fileCount: number
  dirCount: number
  error?: string
}

export interface WorkerProgress {
  type: 'progress'
  currentPath: string
  scanned: number
  total: number
}

function scanRecursive(dirPath: string, maxDepth: number, rootDir: string): WorkerScanResult {
  let size = 0
  let fileCount = 0
  let dirCount = 0
  let scanned = 0

  try {
    const items = fs.readdirSync(dirPath)
    for (const item of items) {
      try {
        const fullPath = path.join(dirPath, item)
        const stat = fs.statSync(fullPath)

        if (stat.isDirectory()) {
          dirCount++
          if (maxDepth > 0) {
            const child = scanRecursive(fullPath, maxDepth - 1, rootDir)
            size += child.size
            fileCount += child.fileCount
            dirCount += child.dirCount
          }
        } else {
          size += stat.size
          fileCount++
        }

        scanned++
        if (scanned % 50 === 0 && parentPort) {
          parentPort.postMessage({
            type: 'progress',
            currentPath: fullPath,
            scanned,
            total: 0,
          } as WorkerProgress)
        }
      } catch {
        continue
      }
    }
  } catch {
    // permission denied
  }

  return { path: dirPath, size, fileCount, dirCount }
}

if (parentPort && workerData) {
  const { dirPath, maxDepth, rootDir } = workerData as WorkerScanRequest
  try {
    const result = scanRecursive(dirPath, maxDepth, rootDir)
    parentPort.postMessage({ type: 'result', ...result })
  } catch (error) {
    parentPort.postMessage({
      type: 'result',
      path: dirPath,
      size: 0,
      fileCount: 0,
      dirCount: 0,
      error: String(error),
    } as WorkerScanResult & { type: string })
  }
}
