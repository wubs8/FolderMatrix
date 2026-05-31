import winston from 'winston'
import DailyRotateFile from 'winston-daily-rotate-file'
import path from 'path'
import { app } from 'electron'

const logDir = path.join(app.getPath('userData'), 'logs')

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ timestamp, level, message, module, ...meta }) => {
    const metaStr = Object.keys(meta).length ? ' ' + JSON.stringify(meta) : ''
    return `[${timestamp}] [${level.toUpperCase()}] [${module || 'main'}] ${message}${metaStr}`
  })
)

const logger = winston.createLogger({
  level: 'info',
  format: logFormat,
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize({ all: true }),
        logFormat
      ),
    }),
    new DailyRotateFile({
      filename: path.join(logDir, 'app-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '30d',
      zippedArchive: true,
    }),
  ],
})

export interface LogEntry {
  id: string
  timestamp: string
  level: string
  module: string
  message: string
  meta?: string
}

let logCache: LogEntry[] = []
const MAX_CACHE = 5000

function getLogger(moduleName = 'main') {
  return {
    debug: (message: string, meta?: any) => {
      const entry: LogEntry = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        timestamp: new Date().toISOString(),
        level: 'debug',
        module: moduleName,
        message,
        meta: meta ? JSON.stringify(meta) : undefined,
      }
      logCache.unshift(entry)
      if (logCache.length > MAX_CACHE) logCache.pop()
      logger.debug(message, { module: moduleName, ...meta })
    },
    info: (message: string, meta?: any) => {
      const entry: LogEntry = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        timestamp: new Date().toISOString(),
        level: 'info',
        module: moduleName,
        message,
        meta: meta ? JSON.stringify(meta) : undefined,
      }
      logCache.unshift(entry)
      if (logCache.length > MAX_CACHE) logCache.pop()
      logger.info(message, { module: moduleName, ...meta })
    },
    warn: (message: string, meta?: any) => {
      const entry: LogEntry = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        timestamp: new Date().toISOString(),
        level: 'warn',
        module: moduleName,
        message,
        meta: meta ? JSON.stringify(meta) : undefined,
      }
      logCache.unshift(entry)
      if (logCache.length > MAX_CACHE) logCache.pop()
      logger.warn(message, { module: moduleName, ...meta })
    },
    error: (message: string, meta?: any) => {
      const entry: LogEntry = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        timestamp: new Date().toISOString(),
        level: 'error',
        module: moduleName,
        message,
        meta: meta ? JSON.stringify(meta) : undefined,
      }
      logCache.unshift(entry)
      if (logCache.length > MAX_CACHE) logCache.pop()
      logger.error(message, { module: moduleName, ...meta })
    },
  }
}

function getLogDir(): string {
  return logDir
}

function getRecentLogs(count: number, level?: string): LogEntry[] {
  if (level) {
    return logCache.filter((e) => e.level === level).slice(0, count)
  }
  return logCache.slice(0, count)
}

function clearLogCache(): void {
  logCache = []
}

export { getLogger, getLogDir, getRecentLogs, clearLogCache }
