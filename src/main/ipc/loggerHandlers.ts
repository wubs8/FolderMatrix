import { ipcMain, shell } from 'electron'
import { getLogger, getLogDir, getRecentLogs, clearLogCache, LogEntry } from '../services/LoggerService'

const mainLogger = getLogger('ipc:logger')

let rendererLogger: ReturnType<typeof getLogger> | null = null

export function registerLoggerHandlers() {
  rendererLogger = getLogger('renderer')

  ipcMain.on('renderer-log', (_event, { level, message, meta }: { level: string; message: string; meta?: any }) => {
    if (!rendererLogger) rendererLogger = getLogger('renderer')
    if (level === 'error') rendererLogger.error(message, meta)
    else if (level === 'warn') rendererLogger.warn(message, meta)
    else if (level === 'debug') rendererLogger.debug(message, meta)
    else rendererLogger.info(message, meta)
  })

  ipcMain.handle('logger:getRecent', async (_event, count: number, level?: string): Promise<LogEntry[]> => {
    return getRecentLogs(count, level)
  })

  ipcMain.handle('logger:clear', async () => {
    clearLogCache()
    mainLogger.info('日志缓存已清除')
  })

  ipcMain.handle('logger:openFolder', async () => {
    const logDir = getLogDir()
    shell.openPath(logDir).catch((e) => {
      mainLogger.error('打开日志文件夹失败', { error: String(e) })
    })
    mainLogger.info('用户打开了日志文件夹')
  })

  mainLogger.info('日志 IPC 处理器已注册')
}

export function getRendererLogger() {
  if (!rendererLogger) rendererLogger = getLogger('renderer')
  return rendererLogger
}
