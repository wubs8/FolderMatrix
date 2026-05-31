import { BrowserWindow } from 'electron'
import fs from 'fs-extra'
import path from 'path'
import { ScanProgress } from '../../shared/types'

export class ScannerService {
  private isScanning = false
  private scannedCount = 0
  private totalItems = 0
  private currentPath = ''
  private window: BrowserWindow | null = null

  setWindow(window: BrowserWindow) {
    this.window = window
  }

  async startScan(dirPath: string): Promise<void> {
    if (this.isScanning) return

    this.isScanning = true
    this.currentPath = dirPath
    this.scannedCount = 0

    try {
      this.totalItems = await this.countItems(dirPath)
      await this.scanRecursive(dirPath)
    } catch (error) {
      console.error('[ScannerService] Scan error:', error)
    } finally {
      this.isScanning = false
      this.emitProgress()
    }
  }

  getProgress(): ScanProgress {
    return {
      current: this.currentPath,
      total: this.totalItems,
      scanned: this.scannedCount,
      isScanning: this.isScanning,
    }
  }

  private async countItems(dirPath: string): Promise<number> {
    let count = 0
    try {
      const items = await fs.readdir(dirPath)
      for (const item of items) {
        try {
          const fullPath = path.join(dirPath, item)
          const stat = await fs.stat(fullPath)
          count++
          if (stat.isDirectory()) {
            count += await this.countItems(fullPath)
          }
        } catch {
          continue
        }
      }
    } catch {
      // permission denied
    }
    return count
  }

  private async scanRecursive(dirPath: string): Promise<void> {
    if (!this.isScanning) return

    try {
      const items = await fs.readdir(dirPath)
      for (const item of items) {
        if (!this.isScanning) break

        try {
          const fullPath = path.join(dirPath, item)
          const stat = await fs.stat(fullPath)
          this.scannedCount++
          this.currentPath = fullPath

          if (this.scannedCount % 10 === 0) {
            this.emitProgress()
          }

          if (stat.isDirectory()) {
            await this.scanRecursive(fullPath)
          }
        } catch {
          continue
        }
      }
    } catch {
      // permission denied
    }
  }

  private emitProgress() {
    if (this.window && !this.window.isDestroyed()) {
      const progress = this.getProgress()
      this.window.webContents.send('scan-progress', progress)
    }
  }

  stopScan(): void {
    this.isScanning = false
  }
}
