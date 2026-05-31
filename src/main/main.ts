import { app, BrowserWindow, Menu } from 'electron'
import path from 'path'
import { FileService } from './services/FileService'
import { FileWatcher } from './services/FileWatcher'
import { ScannerService } from './services/ScannerService'
import { DatabaseService } from './services/DatabaseService'
import { registerAllHandlers } from './ipc/handlers'
import { getLogger } from './services/LoggerService'

let mainWindow: BrowserWindow | null = null
let fileService: FileService
let fileWatcher: FileWatcher
let scannerService: ScannerService
let databaseService: DatabaseService | undefined
const mainLogger = getLogger('main')

const isDev = !app.isPackaged

let menuProcessing = false

function withLock(fn: () => void): () => void {
  return () => {
    if (menuProcessing) return
    menuProcessing = true
    try {
      fn()
    } finally {
      menuProcessing = false
    }
  }
}

function sendToWindow(channel: string, ...args: any[]) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, ...args)
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    title: 'FolderMatrix - 多维磁盘文件夹结构管理系统',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    show: false,
  })

  if (isDev && process.env.VITE_DEV_SERVER_PORT) {
    const devPort = process.env.VITE_DEV_SERVER_PORT
    mainWindow.loadURL(`http://localhost:${devPort}`)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainLogger.info('窗口就绪并显示')
    mainWindow?.show()
  })

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    mainLogger.error('渲染进程异常退出', { reason: details.reason })
  })

  mainWindow.on('focus', () => {
    mainLogger.debug('窗口获得焦点')
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  createAppMenu()
}

function createAppMenu() {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: '文件',
      submenu: [
        {
          label: '扫描目录...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: withLock(() => sendToWindow('menu:scanDirectory')),
        },
        { type: 'separator' },
        { label: '新建文件夹', accelerator: 'CmdOrCtrl+Shift+N', click: withLock(() => sendToWindow('menu:newFolder')) },
        { label: '新建文件', accelerator: 'CmdOrCtrl+N', click: withLock(() => sendToWindow('menu:newFile')) },
        { type: 'separator' },
        { label: '刷新当前视图', accelerator: 'F5', click: withLock(() => sendToWindow('view:refresh')) },
        { type: 'separator' },
        { label: '退出', accelerator: 'CmdOrCtrl+Q', click: () => app.quit() },
      ],
    },
    {
      label: '编辑',
      submenu: [
        { label: '复制', accelerator: 'CmdOrCtrl+C', click: withLock(() => sendToWindow('menu:editCopy')) },
        { label: '剪切', accelerator: 'CmdOrCtrl+X', click: withLock(() => sendToWindow('menu:editCut')) },
        { label: '粘贴', accelerator: 'CmdOrCtrl+V', click: withLock(() => sendToWindow('menu:editPaste')) },
        { type: 'separator' },
        { label: '全选', accelerator: 'CmdOrCtrl+A', click: withLock(() => sendToWindow('menu:editSelectAll')) },
      ],
    },
    {
      label: '查看',
      submenu: [
        { label: '列表视图', accelerator: 'CmdOrCtrl+1', click: withLock(() => sendToWindow('view:change', 'list')) },
        { label: '树状视图', accelerator: 'CmdOrCtrl+2', click: withLock(() => sendToWindow('view:change', 'tree')) },
        { label: '空间占比图', accelerator: 'CmdOrCtrl+3', click: withLock(() => sendToWindow('view:change', 'treemap')) },
        { label: '分类标签视图', accelerator: 'CmdOrCtrl+4', click: withLock(() => sendToWindow('view:change', 'tags')) },
        { type: 'separator' },
        { label: '开发者工具', accelerator: 'F12', click: () => {
          const wc = mainWindow?.webContents
          if (!wc) return
          if (wc.isDevToolsOpened()) {
            wc.closeDevTools()
          } else {
            wc.openDevTools({ mode: 'right' })
          }
        } },
        { type: 'separator' },
        { label: '主题与背景设置...', accelerator: 'CmdOrCtrl+T', click: withLock(() => sendToWindow('menu:themeSettings')) },
      ],
    },
    {
      label: '分类管理',
      submenu: [
        { label: '分类设置...', click: withLock(() => sendToWindow('menu:categorySettings')) },
        { label: '管理标签...', click: withLock(() => sendToWindow('menu:tagManager')) },
        { type: 'separator' },
        { label: '模板管理...', click: withLock(() => sendToWindow('menu:templateManager')) },
        { label: '结构快照...', click: withLock(() => sendToWindow('menu:snapshotManager')) },
      ],
    },
    {
      label: '帮助',
      submenu: [
        { label: '日志监控面板', accelerator: 'CmdOrCtrl+L', click: withLock(() => sendToWindow('menu:logPanel')) },
        { type: 'separator' },
        { label: '关于 FolderMatrix', click: withLock(() => sendToWindow('menu:about')) },
      ],
    },
  ]

  const menu = Menu.buildFromTemplate(template)
  Menu.setApplicationMenu(menu)
}

function initServices() {
  try {
    databaseService = new DatabaseService()
    mainLogger.info('数据库服务初始化完成')
  } catch (e) {
    mainLogger.error('数据库服务初始化失败，将以无数据库模式运行', { error: String(e) })
  }
  fileService = new FileService(databaseService)
  fileWatcher = new FileWatcher()
  scannerService = new ScannerService()
  mainLogger.debug('服务层初始化完成', { hasDB: !!databaseService })
}

app.whenReady().then(async () => {
  mainLogger.info('应用启动')

  createWindow()

  initServices()

  registerAllHandlers(fileService, databaseService, fileWatcher, scannerService, () => mainWindow)
  mainLogger.info('所有 IPC 处理器已注册')

  if (mainWindow) {
    fileWatcher.setWindow(mainWindow)
    scannerService.setWindow(mainWindow)
    mainLogger.debug('服务窗口引用已设置')
  }

  try {
    const disks = await fileService.getDiskInfo()
    const rootPaths = disks.map((d) => d.path)
    mainLogger.info('磁盘探测完成', { count: disks.length, rootPaths })
    if (rootPaths.length > 0) {
      fileService.preloadTreeData(rootPaths).catch((e) =>
        mainLogger.error('启动预加载目录树失败', { error: String(e) })
      )
    }
  } catch (e) {
    mainLogger.error('启动初始化磁盘信息失败', { error: String(e) })
  }

  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      setTimeout(async () => {
        const wc = mainWindow!.webContents
        if (wc.isDestroyed()) return
        wc.send('startup-calc-progress', {
          isCalculating: true,
          finished: false,
          phase: 'detecting',
          currentDisk: '',
          currentDir: '',
          completed: 0,
          total: 0,
          dirsCalculated: {},
        })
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
        if (databaseService) {
          try {
            const deleted = databaseService.cleanupOldHistory(90)
            if (deleted > 0) console.log(`[main] Cleaned up ${deleted} old history records`)
          } catch (e) {
            console.error('[main] history cleanup error:', e)
          }
        }
      }, 2000)
    }
  } catch (e) {
    console.error('[main] startup size calc trigger error:', e)
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (databaseService && typeof databaseService.close === 'function') {
    databaseService.close()
  }
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  if (databaseService && typeof databaseService.close === 'function') {
    databaseService.close()
  }
})
