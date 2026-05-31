export interface FileItem {
  name: string
  path: string
  size: number
  isDirectory: boolean
  modifiedAt: string
  createdAt: string
  extension: string
  tags: Tag[]
  hasSubDirectories?: boolean
  isHidden?: boolean
  isSystem?: boolean
}

export interface Tag {
  id: string
  name: string
  color: string
  categoryId: string
}

export interface TagCategory {
  id: string
  name: string
  color: string
  parentId: string | null
  children: TagCategory[]
}

export interface DirectoryNode {
  name: string
  path: string
  children: DirectoryNode[]
  isDirectory: boolean
  size: number
  fileCount: number
  folderCount: number
  isHidden?: boolean
  isSystem?: boolean
}

export interface BreadcrumbItem {
  name: string
  path: string
}

export interface ScanProgress {
  current: string
  total: number
  scanned: number
  isScanning: boolean
}

export interface StartupCalcProgress {
  isCalculating: boolean
  finished: boolean
  phase: 'detecting' | 'scanning' | 'complete'
  currentDisk: string
  currentDir: string
  completed: number
  total: number
  dirsCalculated: Record<string, number>
  diskName?: string
  diskCompleted?: number
  diskTotal?: number
}

export interface ViewMode {
  type: 'list' | 'tree' | 'treemap' | 'tags'
}

export interface SortConfig {
  field: 'name' | 'size' | 'modifiedAt' | 'type'
  order: 'asc' | 'desc'
}

export interface FilterConfig {
  keyword: string
  tags: string[]
  fileTypes: string[]
  dateRange: [string, string] | null
  minSize: number | null
  maxSize: number | null
}

export interface FolderTemplate {
  id: string
  name: string
  description: string
  structure: DirectoryNode
  createdAt: string
  updatedAt: string
}

export interface StructureSnapshot {
  id: string
  name: string
  path: string
  structure: DirectoryNode
  createdAt: string
}

export interface FileOperationResult {
  success: boolean
  message: string
  error?: string
}

export interface IPCHandlers {
  // File operations
  readDirectory: (dirPath: string, showHidden: boolean) => Promise<FileItem[]>
  readDirectoryPage: (dirPath: string, offset: number, limit: number, showHidden: boolean) => Promise<{ items: FileItem[]; total: number }>
  getDirectoryTree: (dirPath: string) => Promise<DirectoryNode>
  getDirectoryTreeShallow: (dirPath: string, showHidden: boolean) => Promise<DirectoryNode>
  preloadTreeData: (dirPaths: string[]) => Promise<void>
  invalidateCache: (dirPath?: string) => Promise<void>
  calculateFolderSizes: (dirPaths: string[]) => Promise<Record<string, number>>
  createFolder: (parentPath: string, name: string) => Promise<FileOperationResult>
  createFile: (parentPath: string, name: string) => Promise<FileOperationResult>
  deleteFile: (filePath: string, permanent: boolean) => Promise<FileOperationResult>
  renameFile: (oldPath: string, newName: string) => Promise<FileOperationResult>
  moveFile: (sourcePath: string, destPath: string) => Promise<FileOperationResult>
  openFile: (filePath: string) => Promise<FileOperationResult>
  openInExplorer: (filePath: string) => Promise<void>
  copyToClipboard: (filePaths: string[], isCut: boolean) => Promise<void>
  pasteFiles: (targetPath: string) => Promise<FileOperationResult>
  
  // Disk operations
  getDiskInfo: () => Promise<DiskInfo[]>
  scanDirectory: (dirPath: string) => Promise<void>
  getScanProgress: () => Promise<ScanProgress>
  stopScan: () => Promise<void>
  
  // Tag/Category operations
  getTags: () => Promise<Tag[]>
  addTag: (tag: Omit<Tag, 'id'>) => Promise<Tag>
  removeTag: (tagId: string) => Promise<void>
  getFileTags: (filePath: string) => Promise<Tag[]>
  getFilesByTagId: (tagId: string) => Promise<FileItem[]>
  setFileTags: (filePath: string, tagIds: string[]) => Promise<void>
  getTagCategories: () => Promise<TagCategory[]>
  addTagCategory: (category: Omit<TagCategory, 'id'>) => Promise<TagCategory>
  removeTagCategory: (categoryId: string) => Promise<void>
  
  // Bookmark operations
  getBookmarks: () => Promise<Bookmark[]>
  addBookmark: (bookmark: Omit<Bookmark, 'id'>) => Promise<Bookmark>
  removeBookmark: (bookmarkId: string) => Promise<void>
  
  // Template operations
  getTemplates: () => Promise<FolderTemplate[]>
  saveTemplate: (template: Omit<FolderTemplate, 'id' | 'createdAt' | 'updatedAt'>) => Promise<FolderTemplate>
  applyTemplate: (templateId: string, targetPath: string) => Promise<FileOperationResult>
  deleteTemplate: (templateId: string) => Promise<void>
  
  // Snapshot operations
  getSnapshots: (path: string) => Promise<StructureSnapshot[]>
  createSnapshot: (name: string, path: string) => Promise<StructureSnapshot>
  deleteSnapshot: (snapshotId: string) => Promise<void>
  
  // File watching
  startWatching: (dirPath: string) => Promise<void>
  stopWatching: () => Promise<void>
  onFileChange: (callback: (event: FileChangeEvent) => void) => void
  removeFileChangeListener: () => void

  // Menu event listening (main -> renderer)
  onMenuEvent: (channel: string, callback: (...args: any[]) => void) => void
  removeMenuEventListener: (channel: string) => void

  // Scan progress events
  onScanProgress: (callback: (progress: ScanProgress) => void) => void
  removeScanProgressListener: () => void

  // Startup calc progress events
  onStartupCalcProgress: (callback: (progress: StartupCalcProgress) => void) => void
  removeStartupCalcProgressListener: () => void

  // On-demand scan
  onDemandScan: (dirPath: string) => Promise<void>
  buildDeepTree: (dirPath: string, maxDepth: number, showHidden: boolean, showFiles: boolean) => Promise<any>

  // Logging
  log: (level: string, message: string, meta?: any) => void
  getRecentLogs: (count: number, level?: string) => Promise<LogEntry[]>
  clearLogCache: () => Promise<void>
  openLogFolder: () => Promise<void>

  // Utility
  beep: () => Promise<void>
  setWindowOpacity: (alpha: number) => Promise<void>
}

export interface LogEntry {
  id: string
  timestamp: string
  level: string
  module: string
  message: string
  meta?: string
}

export interface DiskInfo {
  name: string
  path: string
  totalSize: number
  usedSize: number
  availableSize: number
  fileSystem: string
}

export interface Bookmark {
  id: string
  name: string
  path: string
  order: number
}

export interface FileChangeEvent {
  type: 'add' | 'addDir' | 'change' | 'unlink' | 'unlinkDir'
  path: string
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system'
  language: 'zh-CN' | 'en-US'
  showHiddenFiles: boolean
  defaultViewMode: ViewMode['type']
  confirmBeforeDelete: boolean
  useRecycleBin: boolean
}

export interface FileRecord {
  id: number
  full_path: string
  name: string
  parent_path: string
  disk: string
  is_dir: number
  extension: string | null
  size: number
  last_modified: number
  last_scan_time: string
  is_deleted: number
}

export interface SizeHistoryEntry {
  id: number
  full_path: string
  name: string
  parent_path: string
  disk: string
  is_dir: number
  extension: string | null
  size: number
  scan_time: string
  batch_id: string
}
