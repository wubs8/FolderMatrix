import { create } from 'zustand'
import { FileItem, ViewMode, SortConfig, FilterConfig, Tag, Bookmark, ScanProgress, DirectoryNode, StartupCalcProgress } from '../../../shared/types'
import { isSystemDrive } from '../utils/index'

interface AppState {
  // Navigation
  currentPath: string
  history: string[]
  historyIndex: number
  isReadOnly: boolean

  // Data
  files: FileItem[]
  directoryTree: DirectoryNode | null
  tags: Tag[]
  bookmarks: Bookmark[]
  scanProgress: ScanProgress | null
  startupCalc: StartupCalcProgress
  isLoading: boolean

  // View
  viewMode: ViewMode['type']
  sortConfig: SortConfig
  filterConfig: FilterConfig
  showHiddenFiles: boolean
  refreshKey: number

  // Selection
  selectedFiles: Set<string>
  hasEverFullySelected: boolean
  contextMenuTarget: string | null

  // Tree View
  treeViewDisk: string
  treeViewRootDir: string
  treeViewShowFiles: boolean
  treeViewTab: 'list' | 'radial'

  // Actions
  setCurrentPath: (path: string) => void
  navigateBack: () => void
  navigateForward: () => void
  navigateUp: () => void
  setFiles: (files: FileItem[]) => void
  updateFileSizes: (sizes: Record<string, number>) => void
  markSelectAllTriggered: () => void
  resetSelectAllFlag: () => void
  setDirectoryTree: (tree: DirectoryNode) => void
  setTags: (tags: Tag[]) => void
  setBookmarks: (bookmarks: Bookmark[]) => void
  setScanProgress: (progress: ScanProgress | null) => void
  setStartupCalc: (progress: StartupCalcProgress) => void
  setLoading: (loading: boolean) => void
  setViewMode: (mode: ViewMode['type']) => void
  setSortConfig: (config: SortConfig) => void
  setFilterConfig: (config: Partial<FilterConfig>) => void
  setShowHiddenFiles: (show: boolean) => void
  toggleShowHiddenFiles: () => void
  toggleFileSelection: (filePath: string) => void
  clearSelection: () => void
  selectAll: () => void
  deselectAll: () => void
  setContextMenuTarget: (path: string | null) => void
  setTreeViewDisk: (disk: string) => void
  setTreeViewRootDir: (dir: string) => void
  setTreeViewShowFiles: (show: boolean) => void
  setTreeViewTab: (tab: 'list' | 'radial') => void
  refresh: () => Promise<void>
  forceRefresh: () => Promise<void>
}

export const useAppStore = create<AppState>((set, get) => ({
  currentPath: '',
  history: [],
  historyIndex: -1,
  isReadOnly: false,
  files: [],
  directoryTree: null,
  tags: [],
  bookmarks: [],
  scanProgress: null,
  startupCalc: {
    isCalculating: false,
    finished: false,
    phase: 'complete',
    currentDisk: '',
    currentDir: '',
    completed: 0,
    total: 0,
    dirsCalculated: {},
  },
  isLoading: false,
  viewMode: 'list',
  sortConfig: { field: 'name', order: 'asc' },
  filterConfig: {
    keyword: '',
    tags: [],
    fileTypes: [],
    dateRange: null,
    minSize: null,
    maxSize: null,
  },
  showHiddenFiles: false,
  refreshKey: 0,
  selectedFiles: new Set(),
  hasEverFullySelected: false,
  contextMenuTarget: null,
  treeViewDisk: '',
  treeViewRootDir: '',
  treeViewShowFiles: false,
  treeViewTab: 'list' as 'list' | 'radial',

  setCurrentPath: (path: string) => {
    const { history, historyIndex } = get()
    const newHistory = history.slice(0, historyIndex + 1)
    newHistory.push(path)
    set({ currentPath: path, history: newHistory, historyIndex: newHistory.length - 1, isReadOnly: isSystemDrive(path), hasEverFullySelected: false, selectedFiles: new Set() })
  },

  navigateBack: () => {
    const { history, historyIndex } = get()
    if (historyIndex > 0) {
      const path = history[historyIndex - 1]
      set({ currentPath: path, historyIndex: historyIndex - 1, isReadOnly: isSystemDrive(path), hasEverFullySelected: false, selectedFiles: new Set() })
    }
  },

  navigateForward: () => {
    const { history, historyIndex } = get()
    if (historyIndex < history.length - 1) {
      const path = history[historyIndex + 1]
      set({ currentPath: path, historyIndex: historyIndex + 1, isReadOnly: isSystemDrive(path), hasEverFullySelected: false, selectedFiles: new Set() })
    }
  },

  navigateUp: () => {
    const { currentPath } = get()
    const parentPath = currentPath.replace(/\\/g, '/').split('/').slice(0, -1).join('/')
    if (parentPath) {
      get().setCurrentPath(parentPath)
    }
  },

  setFiles: (files) => set({ files }),

  updateFileSizes: (sizes: Record<string, number>) => {
    const { files } = get()
    const newFiles = files.map((f) => {
      if (f.isDirectory && sizes[f.path] !== undefined) {
        return { ...f, size: sizes[f.path] }
      }
      return f
    })
    set({ files: newFiles })
  },
  setDirectoryTree: (tree) => set({ directoryTree: tree }),
  setTags: (tags) => set({ tags }),
  setBookmarks: (bookmarks) => set({ bookmarks }),
  setScanProgress: (progress) => set({ scanProgress: progress }),

  setStartupCalc: (progress) => set({ startupCalc: progress }),
  setLoading: (loading) => set({ isLoading: loading }),
  setViewMode: (mode) => set({ viewMode: mode }),

  setSortConfig: (config) => set({ sortConfig: config }),

  setFilterConfig: (config) => {
    const current = get().filterConfig
    set({ filterConfig: { ...current, ...config }, hasEverFullySelected: false, selectedFiles: new Set() })
  },

  setShowHiddenFiles: (show) => set({ showHiddenFiles: show }),

  toggleShowHiddenFiles: () => {
    const newVal = !get().showHiddenFiles
    set({ showHiddenFiles: newVal })
    get().forceRefresh()
  },

  toggleFileSelection: (filePath: string) => {
    const { selectedFiles } = get()
    const newSelection = new Set(selectedFiles)
    if (newSelection.has(filePath)) {
      newSelection.delete(filePath)
    } else {
      newSelection.add(filePath)
    }
    set({ selectedFiles: newSelection })
  },

  clearSelection: () => set({ selectedFiles: new Set() }),

  setContextMenuTarget: (path) => set({ contextMenuTarget: path }),

  setTreeViewDisk: (disk: string) => set({ treeViewDisk: disk, treeViewRootDir: '' }),
  setTreeViewRootDir: (dir: string) => set({ treeViewRootDir: dir }),
  setTreeViewShowFiles: (show: boolean) => set({ treeViewShowFiles: show }),
  setTreeViewTab: (tab: 'list' | 'radial') => set({ treeViewTab: tab }),

  selectAll: () => {
    const { files } = get()
    set({ selectedFiles: new Set(files.map((f) => f.path)) })
  },

  deselectAll: () => set({ selectedFiles: new Set() }),

  markSelectAllTriggered: () => set({ hasEverFullySelected: true }),

  resetSelectAllFlag: () => set({ hasEverFullySelected: false }),

  refresh: async () => {
    const { currentPath, showHiddenFiles, sortConfig } = get()
    if (!currentPath || !window.electronAPI) return

    set({ isLoading: true, selectedFiles: new Set(), hasEverFullySelected: false })
    try {
      const items = await window.electronAPI.readDirectory(currentPath, showHiddenFiles)
      set({ files: sortFileItems(items, sortConfig) })
    } catch (error) {
      console.error('[Store] Refresh error:', error)
      window.alert('刷新失败：' + String(error))
    } finally {
      set({ isLoading: false })
    }
  },

  forceRefresh: async () => {
    const { currentPath, showHiddenFiles, sortConfig } = get()
    if (!currentPath || !window.electronAPI) return

    try {
      await window.electronAPI.invalidateCache(currentPath)
    } catch {
      // ignore
    }

    set({ isLoading: true, refreshKey: get().refreshKey + 1, selectedFiles: new Set(), hasEverFullySelected: false })
    try {
      const items = await window.electronAPI.readDirectory(currentPath, showHiddenFiles)
      set({ files: sortFileItems(items, sortConfig) })
    } catch (error) {
      console.error('[Store] ForceRefresh error:', error)
      window.alert('强制刷新失败：' + String(error))
    } finally {
      set({ isLoading: false })
    }
  },
}))

function sortFileItems(items: FileItem[], sort: SortConfig): FileItem[] {
  if (!items || !items.length) return items || []
  const sorted = [...items]

  sorted.sort((a, b) => {
    if (a.isDirectory && !b.isDirectory) return -1
    if (!a.isDirectory && b.isDirectory) return 1

    const multiplier = sort.order === 'asc' ? 1 : -1

    switch (sort.field) {
      case 'name':
        return multiplier * a.name.localeCompare(b.name)
      case 'size':
        return multiplier * (a.size - b.size)
      case 'modifiedAt':
        return multiplier * (new Date(a.modifiedAt).getTime() - new Date(b.modifiedAt).getTime())
      case 'type':
        return multiplier * (a.extension || '').localeCompare(b.extension || '')
      default:
        return 0
    }
  })

  return sorted
}
