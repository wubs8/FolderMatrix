import { contextBridge, ipcRenderer } from 'electron'
import { IPCHandlers, FileChangeEvent, ScanProgress, StartupCalcProgress } from '../shared/types'

const electronAPI: IPCHandlers = {
  // File operations
  readDirectory: (dirPath: string, showHidden: boolean) => ipcRenderer.invoke('file:readDirectory', dirPath, showHidden),
  readDirectoryPage: (dirPath: string, offset: number, limit: number, showHidden: boolean) => ipcRenderer.invoke('file:readDirectoryPage', dirPath, offset, limit, showHidden),
  getDirectoryTree: (dirPath: string) => ipcRenderer.invoke('file:getDirectoryTree', dirPath),
  getDirectoryTreeShallow: (dirPath: string, showHidden: boolean) => ipcRenderer.invoke('file:getDirectoryTreeShallow', dirPath, showHidden),
  preloadTreeData: (dirPaths: string[]) => ipcRenderer.invoke('file:preloadTreeData', dirPaths),
  invalidateCache: (dirPath?: string) => ipcRenderer.invoke('file:invalidateCache', dirPath),
  calculateFolderSizes: (dirPaths) => ipcRenderer.invoke('file:calculateFolderSizes', dirPaths),
  createFolder: (parentPath, name) => ipcRenderer.invoke('file:createFolder', parentPath, name),
  createFile: (parentPath, name) => ipcRenderer.invoke('file:createFile', parentPath, name),
  deleteFile: (filePath, permanent) => ipcRenderer.invoke('file:deleteFile', filePath, permanent),
  renameFile: (oldPath, newName) => ipcRenderer.invoke('file:renameFile', oldPath, newName),
  moveFile: (sourcePath, destPath) => ipcRenderer.invoke('file:moveFile', sourcePath, destPath),
  openFile: (filePath) => ipcRenderer.invoke('file:openFile', filePath),
  openInExplorer: (filePath) => ipcRenderer.invoke('file:openInExplorer', filePath),
  copyToClipboard: (filePaths, isCut) => ipcRenderer.invoke('edit:copyToClipboard', filePaths, isCut),
  pasteFiles: (targetPath) => ipcRenderer.invoke('edit:pasteFiles', targetPath),
  onDemandScan: (dirPath) => ipcRenderer.invoke('file:onDemandScan', dirPath),
  buildDeepTree: (dirPath, maxDepth, showHidden, showFiles) => ipcRenderer.invoke('file:buildDeepTree', dirPath, maxDepth, showHidden, showFiles),

  // Disk operations
  getDiskInfo: () => ipcRenderer.invoke('disk:getDiskInfo'),
  scanDirectory: (dirPath) => ipcRenderer.invoke('disk:scanDirectory', dirPath),
  getScanProgress: () => ipcRenderer.invoke('disk:getScanProgress'),
  stopScan: () => ipcRenderer.invoke('disk:stopScan'),

  // Tag/Category operations
  getTags: () => ipcRenderer.invoke('tags:getTags'),
  addTag: (tag) => ipcRenderer.invoke('tags:addTag', tag),
  removeTag: (tagId) => ipcRenderer.invoke('tags:removeTag', tagId),
  getFileTags: (filePath) => ipcRenderer.invoke('tags:getFileTags', filePath),
  getFilesByTagId: (tagId) => ipcRenderer.invoke('tags:getFilesByTagId', tagId),
  setFileTags: (filePath, tagIds) => ipcRenderer.invoke('tags:setFileTags', filePath, tagIds),
  getTagCategories: () => ipcRenderer.invoke('tags:getTagCategories'),
  addTagCategory: (category) => ipcRenderer.invoke('tags:addTagCategory', category),
  removeTagCategory: (categoryId) => ipcRenderer.invoke('tags:removeTagCategory', categoryId),

  // Bookmark operations
  getBookmarks: () => ipcRenderer.invoke('bookmarks:getBookmarks'),
  addBookmark: (bookmark) => ipcRenderer.invoke('bookmarks:addBookmark', bookmark),
  removeBookmark: (bookmarkId) => ipcRenderer.invoke('bookmarks:removeBookmark', bookmarkId),

  // Template operations
  getTemplates: () => ipcRenderer.invoke('templates:getTemplates'),
  saveTemplate: (template) => ipcRenderer.invoke('templates:saveTemplate', template),
  applyTemplate: (templateId, targetPath) => ipcRenderer.invoke('templates:applyTemplate', templateId, targetPath),
  deleteTemplate: (templateId) => ipcRenderer.invoke('templates:deleteTemplate', templateId),

  // Snapshot operations
  getSnapshots: (path) => ipcRenderer.invoke('snapshots:getSnapshots', path),
  createSnapshot: (name, path) => ipcRenderer.invoke('snapshots:createSnapshot', name, path),
  deleteSnapshot: (snapshotId) => ipcRenderer.invoke('snapshots:deleteSnapshot', snapshotId),

  // File watching
  startWatching: (dirPath) => ipcRenderer.invoke('watcher:start', dirPath),
  stopWatching: () => ipcRenderer.invoke('watcher:stop'),
  onFileChange: (callback: (event: FileChangeEvent) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: FileChangeEvent) => callback(data)
    ipcRenderer.on('file-changed', handler)
  },
  removeFileChangeListener: () => {
    ipcRenderer.removeAllListeners('file-changed')
  },

  // Menu event listening (main -> renderer)
  onMenuEvent: (channel: string, callback: (...args: any[]) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, ...args: any[]) => callback(...args)
    ipcRenderer.on(channel, handler)
  },
  removeMenuEventListener: (channel: string) => {
    ipcRenderer.removeAllListeners(channel)
  },

  // Scan progress events
  onScanProgress: (callback: (progress: ScanProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: ScanProgress) => callback(data)
    ipcRenderer.on('scan-progress', handler)
  },
  removeScanProgressListener: () => {
    ipcRenderer.removeAllListeners('scan-progress')
  },

  // Startup calc progress events
  onStartupCalcProgress: (callback: (progress: StartupCalcProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: StartupCalcProgress) => callback(data)
    ipcRenderer.on('startup-calc-progress', handler)
  },
  removeStartupCalcProgressListener: () => {
    ipcRenderer.removeAllListeners('startup-calc-progress')
  },

  beep: () => ipcRenderer.invoke('app:beep'),
  setWindowOpacity: (alpha: number) => ipcRenderer.invoke('app:setOpacity', alpha),

  // Logger
  log: (level: string, message: string, meta?: any) => {
    ipcRenderer.send('renderer-log', { level, message, meta })
  },
  getRecentLogs: (count: number, level?: string) => ipcRenderer.invoke('logger:getRecent', count, level),
  clearLogCache: () => ipcRenderer.invoke('logger:clear'),
  openLogFolder: () => ipcRenderer.invoke('logger:openFolder'),
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)

export type ElectronAPI = typeof electronAPI
