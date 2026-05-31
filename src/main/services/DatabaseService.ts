import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs-extra'
import { app } from 'electron'
import { Tag, TagCategory, Bookmark, FolderTemplate, StructureSnapshot, FileRecord, SizeHistoryEntry } from '../../shared/types'

export class DatabaseService {
  private db: Database.Database

  constructor() {
    const dbPath = this.resolveDbPath()
    fs.ensureDirSync(path.dirname(dbPath))
    this.db = new Database(dbPath)
    this.db.pragma('journal_mode = WAL')
    this.initializeTables()
  }

  private resolveDbPath(): string {
    const isDev = !app.isPackaged
    if (isDev) {
      const projectDbPath = path.join(app.getAppPath(), 'data', 'foldermatrix.db')
      try {
        fs.ensureDirSync(path.dirname(projectDbPath))
        const testFile = path.join(path.dirname(projectDbPath), '.write-test')
        fs.writeFileSync(testFile, 'test')
        fs.unlinkSync(testFile)
        return projectDbPath
      } catch {
        // project path not writable, fall through to userData
      }
    }
    const userDataPath = app.getPath('userData')
    fs.ensureDirSync(userDataPath)
    return path.join(userDataPath, 'foldermatrix.db')
  }

  private initializeTables() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tags (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT '#1890ff',
        categoryId TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tag_categories (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT '#1890ff',
        parentId TEXT,
        FOREIGN KEY (parentId) REFERENCES tag_categories(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS file_tags (
        filePath TEXT NOT NULL,
        tagId TEXT NOT NULL,
        PRIMARY KEY (filePath, tagId),
        FOREIGN KEY (tagId) REFERENCES tags(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS bookmarks (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        path TEXT NOT NULL,
        "order" INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS templates (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT DEFAULT '',
        structure TEXT NOT NULL,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS snapshots (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        path TEXT NOT NULL,
        structure TEXT NOT NULL,
        createdAt TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS scan_cache (
        path TEXT PRIMARY KEY,
        size INTEGER NOT NULL DEFAULT 0,
        fileCount INTEGER NOT NULL DEFAULT 0,
        folderCount INTEGER NOT NULL DEFAULT 0,
        updatedAt TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS file_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_path TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        parent_path TEXT NOT NULL,
        disk TEXT NOT NULL,
        is_dir INTEGER NOT NULL DEFAULT 0,
        extension TEXT,
        size INTEGER NOT NULL DEFAULT 0,
        last_modified INTEGER NOT NULL DEFAULT 0,
        last_scan_time TEXT NOT NULL,
        is_deleted INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_fr_full_path ON file_records(full_path);
      CREATE INDEX IF NOT EXISTS idx_fr_parent_path ON file_records(parent_path);
      CREATE INDEX IF NOT EXISTS idx_fr_disk ON file_records(disk);

      CREATE TABLE IF NOT EXISTS size_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_path TEXT NOT NULL,
        name TEXT NOT NULL,
        parent_path TEXT NOT NULL,
        disk TEXT NOT NULL,
        is_dir INTEGER NOT NULL DEFAULT 0,
        extension TEXT,
        size INTEGER NOT NULL DEFAULT 0,
        scan_time TEXT NOT NULL,
        batch_id TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_sh_full_path ON size_history(full_path);
      CREATE INDEX IF NOT EXISTS idx_sh_scan_time ON size_history(scan_time);
      CREATE INDEX IF NOT EXISTS idx_sh_batch ON size_history(batch_id);

      CREATE TABLE IF NOT EXISTS disk_scans (
        disk_path TEXT PRIMARY KEY,
        root_mtime INTEGER NOT NULL DEFAULT 0,
        last_scan_time TEXT NOT NULL
      );
    `)
  }

  // Tag operations
  getTags(): Tag[] {
    return this.db.prepare('SELECT * FROM tags').all() as Tag[]
  }

  addTag(tag: Omit<Tag, 'id'>): Tag {
    const id = this.generateId()
    this.db.prepare('INSERT INTO tags (id, name, color, categoryId) VALUES (?, ?, ?, ?)').run(
      id, tag.name, tag.color, tag.categoryId
    )
    return { id, ...tag }
  }

  removeTag(tagId: string): void {
    this.db.prepare('DELETE FROM tags WHERE id = ?').run(tagId)
    this.db.prepare('DELETE FROM file_tags WHERE tagId = ?').run(tagId)
  }

  getFileTags(filePath: string): Tag[] {
    return this.db.prepare(`
      SELECT t.* FROM tags t
      INNER JOIN file_tags ft ON t.id = ft.tagId
      WHERE ft.filePath = ?
    `).all(filePath) as Tag[]
  }

  getFilePathsByTagId(tagId: string): string[] {
    const rows = this.db.prepare('SELECT filePath FROM file_tags WHERE tagId = ? ORDER BY filePath').all(tagId) as { filePath: string }[]
    return rows.map((r) => r.filePath)
  }

  setFileTags(filePath: string, tagIds: string[]): void {
    const transaction = this.db.transaction(() => {
      this.db.prepare('DELETE FROM file_tags WHERE filePath = ?').run(filePath)
      const insert = this.db.prepare('INSERT INTO file_tags (filePath, tagId) VALUES (?, ?)')
      for (const tagId of tagIds) {
        insert.run(filePath, tagId)
      }
    })
    transaction()
  }

  // Tag category operations
  getTagCategories(): TagCategory[] {
    const categories = this.db.prepare('SELECT * FROM tag_categories').all() as TagCategory[]
    return this.buildCategoryTree(categories)
  }

  addTagCategory(category: Omit<TagCategory, 'id'>): TagCategory {
    const id = this.generateId()
    this.db.prepare(
      'INSERT INTO tag_categories (id, name, color, parentId) VALUES (?, ?, ?, ?)'
    ).run(id, category.name, category.color, category.parentId)
    return { id, ...category }
  }

  removeTagCategory(categoryId: string): void {
    this.db.prepare('DELETE FROM tags WHERE categoryId = ?').run(categoryId)
    this.db.prepare('DELETE FROM tag_categories WHERE id = ?').run(categoryId)
  }

  // Bookmark operations
  getBookmarks(): Bookmark[] {
    return this.db.prepare('SELECT * FROM bookmarks ORDER BY "order" ASC').all() as Bookmark[]
  }

  addBookmark(bookmark: Omit<Bookmark, 'id'>): Bookmark {
    const id = this.generateId()
    this.db.prepare('INSERT INTO bookmarks (id, name, path, "order") VALUES (?, ?, ?, ?)').run(
      id, bookmark.name, bookmark.path, bookmark.order
    )
    return { id, ...bookmark }
  }

  removeBookmark(bookmarkId: string): void {
    this.db.prepare('DELETE FROM bookmarks WHERE id = ?').run(bookmarkId)
  }

  // Template operations
  getTemplates(): FolderTemplate[] {
    const templates = this.db.prepare('SELECT * FROM templates').all() as any[]
    return templates.map((t: any) => ({
      ...t,
      structure: JSON.parse(t.structure),
    }))
  }

  saveTemplate(template: Omit<FolderTemplate, 'id' | 'createdAt' | 'updatedAt'>): FolderTemplate {
    const id = this.generateId()
    const now = new Date().toISOString()
    this.db.prepare(
      'INSERT INTO templates (id, name, description, structure, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, template.name, template.description, JSON.stringify(template.structure), now, now)
    return { id, createdAt: now, updatedAt: now, ...template }
  }

  deleteTemplate(templateId: string): void {
    this.db.prepare('DELETE FROM templates WHERE id = ?').run(templateId)
  }

  // Snapshot operations
  getSnapshots(path: string): StructureSnapshot[] {
    const snapshots = this.db.prepare(
      'SELECT * FROM snapshots WHERE path = ? ORDER BY createdAt DESC'
    ).all(path) as any[]
    return snapshots.map((s: any) => ({
      ...s,
      structure: JSON.parse(s.structure),
    }))
  }

  createSnapshot(name: string, snapshotPath: string, structure: any): StructureSnapshot {
    const id = this.generateId()
    const now = new Date().toISOString()
    this.db.prepare(
      'INSERT INTO snapshots (id, name, path, structure, createdAt) VALUES (?, ?, ?, ?, ?)'
    ).run(id, name, snapshotPath, JSON.stringify(structure), now)
    return { id, name, path: snapshotPath, structure, createdAt: now }
  }

  deleteSnapshot(snapshotId: string): void {
    this.db.prepare('DELETE FROM snapshots WHERE id = ?').run(snapshotId)
  }

  // Scan cache operations
  updateScanCache(dirPath: string, size: number, fileCount: number, folderCount: number): void {
    const now = new Date().toISOString()
    this.db.prepare(`
      INSERT INTO scan_cache (path, size, fileCount, folderCount, updatedAt)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(path) DO UPDATE SET
        size = excluded.size,
        fileCount = excluded.fileCount,
        folderCount = excluded.folderCount,
        updatedAt = excluded.updatedAt
    `).run(dirPath, size, fileCount, folderCount, now)
  }

  private buildCategoryTree(categories: TagCategory[]): TagCategory[] {
    const map = new Map<string, TagCategory>()
    const roots: TagCategory[] = []

    for (const cat of categories) {
      map.set(cat.id, { ...cat, children: [] })
    }

    for (const cat of categories) {
      const node = map.get(cat.id)!
      if (cat.parentId && map.has(cat.parentId)) {
        map.get(cat.parentId)!.children.push(node)
      } else {
        roots.push(node)
      }
    }

    return roots
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  // ========== File Records ==========

  upsertFileRecord(record: {
    full_path: string; name: string; parent_path: string; disk: string;
    is_dir: number; extension: string | null; size: number; last_modified: number; last_scan_time: string;
  }): void {
    this.db.prepare(`
      INSERT INTO file_records (full_path, name, parent_path, disk, is_dir, extension, size, last_modified, last_scan_time, is_deleted)
      VALUES (@full_path, @name, @parent_path, @disk, @is_dir, @extension, @size, @last_modified, @last_scan_time, 0)
      ON CONFLICT(full_path) DO UPDATE SET
        name = excluded.name,
        parent_path = excluded.parent_path,
        disk = excluded.disk,
        is_dir = excluded.is_dir,
        extension = excluded.extension,
        size = excluded.size,
        last_modified = excluded.last_modified,
        last_scan_time = excluded.last_scan_time,
        is_deleted = 0
    `).run(record)
  }

  batchUpsertFileRecords(records: Array<{
    full_path: string; name: string; parent_path: string; disk: string;
    is_dir: number; extension: string | null; size: number; last_modified: number; last_scan_time: string;
  }>): void {
    if (records.length === 0) return
    const transaction = this.db.transaction((items: typeof records) => {
      const stmt = this.db.prepare(`
        INSERT INTO file_records (full_path, name, parent_path, disk, is_dir, extension, size, last_modified, last_scan_time, is_deleted)
        VALUES (@full_path, @name, @parent_path, @disk, @is_dir, @extension, @size, @last_modified, @last_scan_time, 0)
        ON CONFLICT(full_path) DO UPDATE SET
          name = excluded.name,
          parent_path = excluded.parent_path,
          disk = excluded.disk,
          is_dir = excluded.is_dir,
          extension = excluded.extension,
          size = excluded.size,
          last_modified = excluded.last_modified,
          last_scan_time = excluded.last_scan_time,
          is_deleted = 0
      `)
      for (const item of items) {
        stmt.run(item)
      }
    })
    transaction(records)
  }

  getFolderSizes(paths: string[]): Record<string, number> {
    if (paths.length === 0) return {}
    const placeholders = paths.map(() => '?').join(',')
    const rows = this.db.prepare(
      `SELECT full_path, size FROM file_records WHERE full_path IN (${placeholders}) AND is_dir = 1 AND is_deleted = 0`
    ).all(...paths) as { full_path: string; size: number }[]
    const result: Record<string, number> = {}
    for (const row of rows) {
      result[row.full_path] = row.size
    }
    return result
  }

  getFileRecord(fullPath: string): FileRecord | undefined {
    return this.db.prepare('SELECT * FROM file_records WHERE full_path = ?').get(fullPath) as FileRecord | undefined
  }

  markDeletedByParent(parentPath: string, scanTime: string): void {
    this.db.prepare(
      `UPDATE file_records SET is_deleted = 1, last_scan_time = ? WHERE parent_path LIKE ? AND is_deleted = 0`
    ).run(scanTime, `${parentPath}%`)
  }

  // ========== Size History ==========

  insertSizeHistory(records: Array<{
    full_path: string; name: string; parent_path: string; disk: string;
    is_dir: number; extension: string | null; size: number; scan_time: string; batch_id: string;
  }>): void {
    if (records.length === 0) return
    const transaction = this.db.transaction((items: typeof records) => {
      const stmt = this.db.prepare(`
        INSERT INTO size_history (full_path, name, parent_path, disk, is_dir, extension, size, scan_time, batch_id)
        VALUES (@full_path, @name, @parent_path, @disk, @is_dir, @extension, @size, @scan_time, @batch_id)
      `)
      for (const item of items) {
        stmt.run(item)
      }
    })
    transaction(records)
  }

  getLatestHistoryByPath(fullPath: string): SizeHistoryEntry | undefined {
    return this.db.prepare(
      `SELECT * FROM size_history WHERE full_path = ? ORDER BY scan_time DESC LIMIT 1`
    ).get(fullPath) as SizeHistoryEntry | undefined
  }

  getHistoryByPath(fullPath: string, limit: number = 10): SizeHistoryEntry[] {
    return this.db.prepare(
      `SELECT * FROM size_history WHERE full_path = ? ORDER BY scan_time DESC LIMIT ?`
    ).all(fullPath, limit) as SizeHistoryEntry[]
  }

  getLatestBatchId(): string | undefined {
    const row = this.db.prepare(
      `SELECT batch_id FROM size_history ORDER BY scan_time DESC LIMIT 1`
    ).get() as { batch_id: string } | undefined
    return row?.batch_id
  }

  cleanupOldHistory(retainDays: number = 90): number {
    const cutoff = new Date(Date.now() - retainDays * 24 * 60 * 60 * 1000).toISOString()
    const result = this.db.prepare('DELETE FROM size_history WHERE scan_time < ?').run(cutoff)
    return result.changes
  }

  // ========== Disk Scan Tracking ==========

  getRecordCount(): number {
    const row = this.db.prepare('SELECT COUNT(*) as cnt FROM file_records').get() as { cnt: number }
    return row.cnt
  }

  getDiskScan(diskPath: string): { root_mtime: number; last_scan_time: string } | undefined {
    return this.db.prepare('SELECT root_mtime, last_scan_time FROM disk_scans WHERE disk_path = ?').get(diskPath) as any
  }

  upsertDiskScan(diskPath: string, rootMtime: number, scanTime: string): void {
    this.db.prepare(`
      INSERT INTO disk_scans (disk_path, root_mtime, last_scan_time)
      VALUES (?, ?, ?)
      ON CONFLICT(disk_path) DO UPDATE SET
        root_mtime = excluded.root_mtime,
        last_scan_time = excluded.last_scan_time
    `).run(diskPath, rootMtime, scanTime)
  }

  getFilePathsByParent(parentPath: string): string[] {
    const rows = this.db.prepare(
      'SELECT full_path FROM file_records WHERE parent_path = ? AND is_deleted = 0'
    ).all(parentPath) as { full_path: string }[]
    return rows.map((r) => r.full_path)
  }

  hasRootLevelEntries(diskPaths: string[]): boolean {
    if (diskPaths.length === 0) return false
    const placeholders = diskPaths.map(() => '?').join(',')
    const row = this.db.prepare(
      `SELECT COUNT(*) as cnt FROM file_records WHERE parent_path IN (${placeholders}) AND is_dir = 1 AND is_deleted = 0`
    ).get(...diskPaths) as { cnt: number }
    return row.cnt > 0
  }

  close(): void {
    this.db.close()
  }
}
