import { ipcMain, clipboard, dialog, BrowserWindow } from 'electron'
import path from 'path'
import fs from 'fs-extra'
import { IPC } from '../../shared/ipcChannels'
import { FileService } from '../services/FileService'
import { ScannerService } from '../services/ScannerService'
import { getLogger } from '../services/LoggerService'

export function registerFileHandlers(fileService: FileService, scannerService: ScannerService, getMainWindow: () => BrowserWindow | null) {
  const log = getLogger('ipc:file')

  ipcMain.handle(IPC.FILE.READ_DIR, (_event, dirPath: string, showHidden: boolean) => {
    log.debug('读取目录', { dirPath, showHidden })
    return fileService.readDirectory(dirPath, showHidden)
  })
  ipcMain.handle(IPC.FILE.READ_DIR_PAGE, (_event, dirPath: string, offset: number, limit: number, showHidden: boolean) => {
    log.debug('分页读取目录', { dirPath, offset, limit, showHidden })
    return fileService.readDirectoryPage(dirPath, offset, limit, showHidden)
  })
  ipcMain.handle(IPC.FILE.GET_TREE, (_event, dirPath: string) => fileService.getDirectoryTree(dirPath))
  ipcMain.handle(IPC.FILE.GET_TREE_SHALLOW, (_event, dirPath: string, showHidden: boolean) => fileService.getDirectoryTreeShallow(dirPath, showHidden))
  ipcMain.handle(IPC.FILE.PRELOAD_TREE, (_event, dirPaths: string[]) => {
    log.info('预加载目录树', { count: dirPaths.length })
    return fileService.preloadTreeData(dirPaths)
  })
  ipcMain.handle(IPC.FILE.INVALIDATE_CACHE, (_event, dirPath?: string) => {
    log.debug('缓存失效', { dirPath: dirPath || '全部' })
    return fileService.invalidateCache(dirPath)
  })
  ipcMain.handle(IPC.FILE.CALC_FOLDER_SIZES, (_event, dirPaths: string[]) => fileService.calculateFolderSizes(dirPaths))
  ipcMain.handle(IPC.FILE.ON_DEMAND_SCAN, (_event, dirPath: string) => {
    log.info('按需扫描', { dirPath })
    return fileService.onDemandScan(dirPath)
  })
  ipcMain.handle(IPC.FILE.BUILD_DEEP_TREE, (_event, dirPath: string, maxDepth: number, showHidden: boolean, showFiles: boolean) =>
    fileService.buildDeepTree(dirPath, maxDepth, showHidden, showFiles))
  ipcMain.handle(IPC.FILE.CREATE_FOLDER, async (_event, parentPath: string, name: string) => {
    log.info('创建文件夹', { parentPath, name })
    try {
      const result = await fileService.createFolder(parentPath, name)
      log.info('文件夹创建成功', { parentPath, name })
      return result
    } catch (e) {
      log.error('创建文件夹失败', { parentPath, name, error: String(e) })
      throw e
    }
  })
  ipcMain.handle(IPC.FILE.CREATE_FILE, async (_event, parentPath: string, name: string) => {
    log.info('创建文件', { parentPath, name })
    try {
      const result = await fileService.createFile(parentPath, name)
      log.info('文件创建成功', { parentPath, name })
      return result
    } catch (e) {
      log.error('创建文件失败', { parentPath, name, error: String(e) })
      throw e
    }
  })
  ipcMain.handle(IPC.FILE.DELETE, async (_event, filePath: string, permanent: boolean) => {
    log.info('删除文件/夹', { filePath, permanent })
    try {
      const result = await fileService.deleteFile(filePath, permanent)
      log.info('删除成功', { filePath, permanent })
      return result
    } catch (e) {
      log.error('删除失败', { filePath, permanent, error: String(e) })
      throw e
    }
  })
  ipcMain.handle(IPC.FILE.RENAME, async (_event, oldPath: string, newName: string) => {
    log.info('重命名', { oldPath, newName })
    try {
      const result = await fileService.renameFile(oldPath, newName)
      log.info('重命名成功', { oldPath, newName })
      return result
    } catch (e) {
      log.error('重命名失败', { oldPath, newName, error: String(e) })
      throw e
    }
  })
  ipcMain.handle(IPC.FILE.MOVE, async (_event, sourcePath: string, destPath: string) => {
    log.info('移动文件/夹', { from: sourcePath, to: destPath })
    try {
      const result = await fileService.moveFile(sourcePath, destPath)
      log.info('移动成功', { from: sourcePath, to: destPath })
      return result
    } catch (e) {
      log.error('移动失败', { from: sourcePath, to: destPath, error: String(e) })
      throw e
    }
  })
  ipcMain.handle(IPC.FILE.OPEN, (_event, filePath: string) => {
    log.info('打开文件', { filePath })
    return fileService.openFile(filePath)
  })
  ipcMain.handle(IPC.FILE.OPEN_IN_EXPLORER, (_event, filePath: string) => {
    log.debug('在资源管理器中打开', { filePath })
    return fileService.openInExplorer(filePath)
  })

  ipcMain.handle(IPC.FILE.CLIPBOARD_COPY, (_event, filePaths: string[], isCut: boolean) => {
    const action = isCut ? '剪切' : '复制'
    log.info(`${action}文件`, { count: filePaths.length })
    const data = JSON.stringify({ paths: filePaths, isCut })
    clipboard.writeText(data)
  })

  ipcMain.handle(IPC.FILE.CLIPBOARD_PASTE, async (_event, targetPath: string) => {
    const raw = clipboard.readText()
    try {
      const { paths: sourcePaths, isCut } = JSON.parse(raw)
      if (!sourcePaths || !Array.isArray(sourcePaths) || sourcePaths.length === 0) {
        log.warn('粘贴失败：剪贴板为空')
        return { success: false, message: '剪贴板中没有文件数据' }
      }
      if (sourcePaths.some((p: string) => path.resolve(p) === path.resolve(targetPath))) {
        log.warn('粘贴失败：源位置相同', { targetPath })
        return { success: false, message: '不能粘贴到源位置' }
      }
      if (isCut) {
        const moveCount = sourcePaths.length
        if (moveCount > 1) {
          const mainWindow = getMainWindow()
          const confirmed = await new Promise<boolean>((resolve) => {
            if (!mainWindow) { resolve(true); return }
            dialog.showMessageBox(mainWindow, {
              type: 'warning',
              title: '确认移动文件',
              message: `正在移动 ${moveCount} 个文件/文件夹到当前目录，是否继续？`,
              buttons: ['取消', '确认移动'],
              defaultId: 0,
              cancelId: 0,
            }).then(({ response }) => resolve(response === 1))
          })
          if (!confirmed) {
            log.info('用户取消了批量移动', { count: moveCount })
            return { success: false, message: '用户取消' }
          }
        }
        for (const src of sourcePaths) {
          const dest = path.join(targetPath, path.basename(src))
          await fs.move(src, dest, { overwrite: true })
        }
        clipboard.clear()
        log.info('剪切粘贴成功', { count: sourcePaths.length, targetPath })
      } else {
        for (const src of sourcePaths) {
          const dest = path.join(targetPath, path.basename(src))
          await fs.copy(src, dest)
        }
        log.info('复制粘贴成功', { count: sourcePaths.length, targetPath })
      }
      fileService.invalidateCache(targetPath)
      return { success: true, message: isCut ? '移动成功' : '粘贴成功' }
    } catch (error) {
      log.error('粘贴操作失败', { targetPath, error: String(error) })
      return { success: false, message: '粘贴失败: ' + String(error) }
    }
  })

  ipcMain.handle(IPC.DISK.GET_INFO, () => {
    log.debug('获取磁盘信息')
    return fileService.getDiskInfo()
  })
  ipcMain.handle(IPC.DISK.SCAN, (_event, dirPath: string) => {
    log.info('开始磁盘扫描', { dirPath })
    return scannerService.startScan(dirPath)
  })
  ipcMain.handle(IPC.DISK.GET_SCAN_PROGRESS, () => scannerService.getProgress())
  ipcMain.handle(IPC.DISK.STOP_SCAN, () => {
    log.info('停止磁盘扫描')
    return scannerService.stopScan()
  })
}