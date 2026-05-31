import { ipcMain, shell, BrowserWindow } from 'electron'
import { IPC } from '../../shared/ipcChannels'
import { FileService } from '../services/FileService'
import { DatabaseService } from '../services/DatabaseService'
import { FileWatcher } from '../services/FileWatcher'
import { ScannerService } from '../services/ScannerService'
import { registerFileHandlers } from './fileHandlers'
import { registerDbHandlers } from './dbHandlers'
import { registerLoggerHandlers, getRendererLogger } from './loggerHandlers'

export function registerAllHandlers(
  fileService: FileService,
  databaseService: DatabaseService | undefined,
  fileWatcher: FileWatcher,
  scannerService: ScannerService,
  getMainWindow: () => BrowserWindow | null,
) {
  registerFileHandlers(fileService, scannerService, getMainWindow)
  registerDbHandlers(databaseService, fileService)
  registerLoggerHandlers()

  ipcMain.handle(IPC.WATCHER.START, (_event, dirPath: string) => fileWatcher.startWatching(dirPath))
  ipcMain.handle(IPC.WATCHER.STOP, () => fileWatcher.stopWatching())

  ipcMain.handle(IPC.APP.BEEP, () => { shell.beep() })
  ipcMain.handle(IPC.APP.SET_OPACITY, (_event, alpha: number) => {
    getMainWindow()?.setOpacity(alpha)
  })

  // Startup size calculation
  ipcMain.handle('disk:startStartupSizeCalc', async () => {
    const mainWindow = getMainWindow()
    if (!mainWindow) return
    const wc = mainWindow.webContents
    await fileService.startStartupSizeCalculation((progress) => {
      if (!wc.isDestroyed()) {
        wc.send('startup-calc-progress', {
          isCalculating: progress.phase !== 'complete',
          finished: progress.phase === 'complete',
          ...progress,
        })
      }
    })
    if (!wc.isDestroyed()) {
      wc.send('startup-calc-progress', {
        isCalculating: false,
        finished: true,
        phase: 'complete',
        currentDisk: '',
        currentDir: '',
        completed: 0,
        total: 0,
        dirsCalculated: {},
      })
    }
  })
}