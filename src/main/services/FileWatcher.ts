import { BrowserWindow } from 'electron'
import chokidar, { FSWatcher } from 'chokidar'
import { FileChangeEvent } from '../../shared/types'

export class FileWatcher {
  private watcher: FSWatcher | null = null
  private window: BrowserWindow | null = null

  setWindow(window: BrowserWindow) {
    this.window = window
  }

  async startWatching(dirPath: string): Promise<void> {
    await this.stopWatching()

    this.watcher = chokidar.watch(dirPath, {
      ignored: /(^|[\/\\])\../,
      persistent: true,
      ignoreInitial: true,
      depth: 5,
    })

    this.watcher
      .on('add', (filePath: string) => this.notifyChange('add', filePath))
      .on('addDir', (filePath: string) => this.notifyChange('addDir', filePath))
      .on('change', (filePath: string) => this.notifyChange('change', filePath))
      .on('unlink', (filePath: string) => this.notifyChange('unlink', filePath))
      .on('unlinkDir', (filePath: string) => this.notifyChange('unlinkDir', filePath))
      .on('error', (error: unknown) => console.error('[FileWatcher] Error:', error))
  }

  async stopWatching(): Promise<void> {
    if (this.watcher) {
      await this.watcher.close()
      this.watcher = null
    }
  }

  private notifyChange(type: FileChangeEvent['type'], path: string) {
    if (this.window && !this.window.isDestroyed()) {
      const event: FileChangeEvent = { type, path }
      this.window.webContents.send('file-changed', event)
    }
  }
}
