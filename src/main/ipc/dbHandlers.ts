import { ipcMain } from 'electron'
import path from 'path'
import fs from 'fs-extra'
import { IPC } from '../../shared/ipcChannels'
import { FileItem } from '../../shared/types'
import { DatabaseService } from '../services/DatabaseService'
import { FileService } from '../services/FileService'
import { getLogger } from '../services/LoggerService'

export function registerDbHandlers(databaseService: DatabaseService | undefined, fileService: FileService) {
  const log = getLogger('ipc:db')

  function getDB(): DatabaseService {
    if (!databaseService) throw new Error('Database unavailable')
    return databaseService
  }

  ipcMain.handle(IPC.TAGS.GET_ALL, () => { try { return getDB().getTags() } catch { log.warn('获取标签列表失败'); return [] } })
  ipcMain.handle(IPC.TAGS.ADD, (_event, tag) => {
    try {
      const result = getDB().addTag(tag)
      log.info('添加标签', { tag })
      return result
    } catch { log.error('添加标签失败', { tag }); return null }
  })
  ipcMain.handle(IPC.TAGS.REMOVE, (_event, tagId: string) => {
    try {
      getDB().removeTag(tagId)
      log.info('删除标签', { tagId })
    } catch { log.warn('删除标签失败', { tagId }) }
  })
  ipcMain.handle(IPC.TAGS.GET_FILE_TAGS, (_event, filePath: string) => { try { return getDB().getFileTags(filePath) } catch { return [] } })
  ipcMain.handle(IPC.TAGS.GET_FILES_BY_TAG, async (_event, tagId: string) => {
    try {
      const d = getDB()
      const filePaths = d.getFilePathsByTagId(tagId)
      const tag = d.getTags().find((t) => t.id === tagId)
      const items: FileItem[] = []
      for (const filePath of filePaths) {
        try {
          const stat = await fs.stat(filePath)
          items.push({
            name: path.basename(filePath),
            path: filePath,
            size: stat.size,
            isDirectory: stat.isDirectory(),
            modifiedAt: stat.mtime.toISOString(),
            createdAt: stat.birthtime.toISOString(),
            extension: path.extname(filePath),
            tags: tag ? [tag] : [],
          })
        } catch {
          continue
        }
      }
      return items
    } catch { return [] }
  })
  ipcMain.handle(IPC.TAGS.SET_FILE_TAGS, (_event, filePath: string, tagIds: string[]) => {
    try {
      getDB().setFileTags(filePath, tagIds)
      log.debug('设置文件标签', { filePath, tagIds })
    } catch { log.warn('设置文件标签失败', { filePath }) }
  })
  ipcMain.handle(IPC.TAGS.GET_CATEGORIES, () => { try { return getDB().getTagCategories() } catch { return [] } })
  ipcMain.handle(IPC.TAGS.ADD_CATEGORY, (_event, category) => {
    try {
      const result = getDB().addTagCategory(category)
      log.info('添加分类', { category })
      return result
    } catch { return null }
  })
  ipcMain.handle(IPC.TAGS.REMOVE_CATEGORY, (_event, categoryId: string) => {
    try {
      getDB().removeTagCategory(categoryId)
      log.info('删除分类', { categoryId })
    } catch { log.warn('删除分类失败', { categoryId }) }
  })

  ipcMain.handle(IPC.BOOKMARKS.GET_ALL, () => { try { return getDB().getBookmarks() } catch { return [] } })
  ipcMain.handle(IPC.BOOKMARKS.ADD, (_event, bookmark) => {
    try {
      const result = getDB().addBookmark(bookmark)
      log.info('添加书签', { bookmark })
      return result
    } catch { return null }
  })
  ipcMain.handle(IPC.BOOKMARKS.REMOVE, (_event, bookmarkId: string) => {
    try {
      getDB().removeBookmark(bookmarkId)
      log.info('删除书签', { bookmarkId })
    } catch { log.warn('删除书签失败', { bookmarkId }) }
  })

  ipcMain.handle(IPC.TEMPLATES.GET_ALL, () => { try { return getDB().getTemplates() } catch { return [] } })
  ipcMain.handle(IPC.TEMPLATES.SAVE, (_event, template) => {
    try {
      const result = getDB().saveTemplate(template)
      log.info('保存模板', { name: template.name })
      return result
    } catch { return null }
  })
  ipcMain.handle(IPC.TEMPLATES.APPLY, async (_event, templateId: string, targetPath: string) => {
    try {
      const d = getDB()
      const templates = d.getTemplates()
      const template = templates.find((t) => t.id === templateId)
      if (!template) return { success: false, message: '模板不存在' }
      await applyStructure(template.structure, targetPath)
      log.info('应用模板成功', { templateId, targetPath })
      return { success: true, message: '模板应用成功' }
    } catch (error) {
      log.error('应用模板失败', { templateId, targetPath, error: String(error) })
      return { success: false, message: '模板应用失败', error: String(error) }
    }
  })
  ipcMain.handle(IPC.TEMPLATES.DELETE, (_event, templateId: string) => {
    try {
      getDB().deleteTemplate(templateId)
      log.info('删除模板', { templateId })
    } catch { log.warn('删除模板失败', { templateId }) }
  })

  ipcMain.handle(IPC.SNAPSHOTS.GET_ALL, (_event, snapPath: string) => { try { return getDB().getSnapshots(snapPath) } catch { return [] } })
  ipcMain.handle(IPC.SNAPSHOTS.CREATE, async (_event, name: string, snapPath: string) => {
    try {
      const structure = await fileService.getDirectoryTree(snapPath)
      const result = getDB().createSnapshot(name, snapPath, structure)
      log.info('创建快照', { name, snapPath })
      return result
    } catch { log.error('创建快照失败', { name, snapPath }); return null }
  })
  ipcMain.handle(IPC.SNAPSHOTS.DELETE, (_event, snapshotId: string) => {
    try {
      getDB().deleteSnapshot(snapshotId)
      log.info('删除快照', { snapshotId })
    } catch { log.warn('删除快照失败', { snapshotId }) }
  })
}

async function applyStructure(node: any, basePath: string) {
  for (const child of node.children || []) {
    const childPath = path.join(basePath, child.name)
    if (child.isDirectory) {
      await fs.ensureDir(childPath)
      await applyStructure(child, childPath)
    }
  }
}