export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const k = 1024
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + units[i]
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))

  if (days === 0) return '今天'
  if (days === 1) return '昨天'
  if (days < 7) return `${days}天前`
  
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  if (year === now.getFullYear()) {
    return `${month}-${day}`
  }
  return `${year}-${month}-${day}`
}

export function getFileIcon(extension: string, isDirectory: boolean): string {
  if (isDirectory) return 'folder'
  
  const iconMap: Record<string, string> = {
    '.txt': 'file-text',
    '.md': 'file-text',
    '.pdf': 'file-pdf',
    '.doc': 'file-word',
    '.docx': 'file-word',
    '.xls': 'file-excel',
    '.xlsx': 'file-excel',
    '.ppt': 'file-ppt',
    '.pptx': 'file-ppt',
    '.jpg': 'file-image',
    '.jpeg': 'file-image',
    '.png': 'file-image',
    '.gif': 'file-image',
    '.svg': 'file-image',
    '.webp': 'file-image',
    '.mp4': 'file-video',
    '.avi': 'file-video',
    '.mkv': 'file-video',
    '.mp3': 'file-audio',
    '.wav': 'file-audio',
    '.flac': 'file-audio',
    '.zip': 'file-zip',
    '.rar': 'file-zip',
    '.7z': 'file-zip',
    '.tar': 'file-zip',
    '.gz': 'file-zip',
    '.js': 'file-code',
    '.ts': 'file-code',
    '.tsx': 'file-code',
    '.jsx': 'file-code',
    '.py': 'file-code',
    '.java': 'file-code',
    '.cpp': 'file-code',
    '.html': 'file-code',
    '.css': 'file-code',
    '.json': 'file-code',
    '.exe': 'file-executable',
    '.dll': 'file-executable',
    '.apk': 'file-executable',
    '.dmg': 'file-executable',
  }

  return iconMap[extension.toLowerCase()] || 'file-unknown'
}

export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout>
  return (...args: Parameters<T>) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
}

export function getParentPath(filePath: string): string {
  const parts = filePath.replace(/\\/g, '/').split('/')
  parts.pop()
  return parts.join('/') || '/'
}

export function joinPaths(...paths: string[]): string {
  return paths.join('/').replace(/\/+/g, '/')
}

export function isSystemDrive(dirPath: string): boolean {
  if (!dirPath) return false
  // Check if path is on C drive (Windows) - case-insensitive
  return /^[cC]:\\/.test(dirPath) || /^[cC]:$/.test(dirPath)
}

export const TAG_COLORS = [
  '#1890ff', '#52c41a', '#faad14', '#f5222d',
  '#722ed1', '#13c2c2', '#eb2f96', '#fa8c16',
  '#2f54eb', '#a0d911', '#fa541c', '#1d39c4',
]
