import React, { useEffect, useState, useCallback } from 'react'
import { Tree, Spin } from 'antd'
import {
  FolderOutlined,
  FolderOpenOutlined,
  StarOutlined,
  DesktopOutlined,
  FileOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  FileWordOutlined,
  FileExcelOutlined,
  FilePptOutlined,
  FileTextOutlined,
  FileZipOutlined,
  FileUnknownOutlined,
  PlayCircleOutlined,
  AudioOutlined,
  CodeOutlined,
} from '@ant-design/icons'
import { useAppStore } from '../../store/index'

const MAX_TREE_ITEMS = 200

const fileIconMap: Record<string, React.ReactNode> = {
  '.jpg': <FileImageOutlined style={{ color: 'var(--color-image, #f97316)' }} />,
  '.jpeg': <FileImageOutlined style={{ color: 'var(--color-image, #f97316)' }} />,
  '.png': <FileImageOutlined style={{ color: 'var(--color-image, #f97316)' }} />,
  '.gif': <FileImageOutlined style={{ color: 'var(--color-image, #f97316)' }} />,
  '.bmp': <FileImageOutlined style={{ color: 'var(--color-image, #f97316)' }} />,
  '.webp': <FileImageOutlined style={{ color: 'var(--color-image, #f97316)' }} />,
  '.svg': <FileImageOutlined style={{ color: 'var(--color-image, #f97316)' }} />,
  '.ico': <FileImageOutlined style={{ color: 'var(--color-image, #f97316)' }} />,
  '.mp4': <PlayCircleOutlined style={{ color: 'var(--color-video, #ec4899)' }} />,
  '.avi': <PlayCircleOutlined style={{ color: 'var(--color-video, #ec4899)' }} />,
  '.mkv': <PlayCircleOutlined style={{ color: 'var(--color-video, #ec4899)' }} />,
  '.mov': <PlayCircleOutlined style={{ color: 'var(--color-video, #ec4899)' }} />,
  '.wmv': <PlayCircleOutlined style={{ color: 'var(--color-video, #ec4899)' }} />,
  '.flv': <PlayCircleOutlined style={{ color: 'var(--color-video, #ec4899)' }} />,
  '.mp3': <AudioOutlined style={{ color: 'var(--color-audio, #8b5cf6)' }} />,
  '.wav': <AudioOutlined style={{ color: 'var(--color-audio, #8b5cf6)' }} />,
  '.flac': <AudioOutlined style={{ color: 'var(--color-audio, #8b5cf6)' }} />,
  '.aac': <AudioOutlined style={{ color: 'var(--color-audio, #8b5cf6)' }} />,
  '.ogg': <AudioOutlined style={{ color: 'var(--color-audio, #8b5cf6)' }} />,
  '.pdf': <FilePdfOutlined style={{ color: 'var(--color-pdf, #ef4444)' }} />,
  '.doc': <FileWordOutlined style={{ color: 'var(--color-doc, #2563eb)' }} />,
  '.docx': <FileWordOutlined style={{ color: 'var(--color-doc, #2563eb)' }} />,
  '.xls': <FileExcelOutlined style={{ color: '#217346' }} />,
  '.xlsx': <FileExcelOutlined style={{ color: '#217346' }} />,
  '.ppt': <FilePptOutlined style={{ color: '#d24726' }} />,
  '.pptx': <FilePptOutlined style={{ color: '#d24726' }} />,
  '.txt': <FileTextOutlined style={{ color: 'var(--color-text, #64748b)' }} />,
  '.md': <FileTextOutlined style={{ color: 'var(--color-text, #64748b)' }} />,
  '.zip': <FileZipOutlined style={{ color: 'var(--color-archive, #f59e0b)' }} />,
  '.rar': <FileZipOutlined style={{ color: 'var(--color-archive, #f59e0b)' }} />,
  '.7z': <FileZipOutlined style={{ color: 'var(--color-archive, #f59e0b)' }} />,
  '.tar': <FileZipOutlined style={{ color: 'var(--color-archive, #f59e0b)' }} />,
  '.gz': <FileZipOutlined style={{ color: 'var(--color-archive, #f59e0b)' }} />,
  '.js': <CodeOutlined style={{ color: '#f7df1e' }} />,
  '.ts': <CodeOutlined style={{ color: 'var(--color-code, #10b981)' }} />,
  '.tsx': <CodeOutlined style={{ color: 'var(--color-code, #10b981)' }} />,
  '.jsx': <CodeOutlined style={{ color: '#61dafb' }} />,
  '.py': <CodeOutlined style={{ color: '#3776ab' }} />,
  '.java': <CodeOutlined style={{ color: '#ed8b00' }} />,
  '.cpp': <CodeOutlined style={{ color: '#00599c' }} />,
  '.c': <CodeOutlined style={{ color: '#00599c' }} />,
  '.html': <CodeOutlined style={{ color: '#e44d26' }} />,
  '.css': <CodeOutlined style={{ color: '#1572b6' }} />,
  '.json': <CodeOutlined style={{ color: 'var(--color-text, #64748b)' }} />,
  '.xml': <CodeOutlined style={{ color: '#005fad' }} />,
  '.yaml': <CodeOutlined style={{ color: '#6db33f' }} />,
  '.yml': <CodeOutlined style={{ color: '#6db33f' }} />,
}

function getFileIcon(extension: string): React.ReactNode {
  return fileIconMap[extension] || <FileOutlined style={{ color: 'var(--text-tertiary, #94a3b8)' }} />
}

function updateNodeChildren(tree: any[], key: string, children: any[]): any[] {
  for (let i = 0; i < tree.length; i++) {
    if (tree[i].key === key) {
      tree[i] = { ...tree[i], children }
      return [...tree]
    }
    if (tree[i].children) {
      const updated = updateNodeChildren(tree[i].children, key, children)
      if (updated !== tree[i].children) {
        tree[i] = { ...tree[i], children: updated }
        return [...tree]
      }
    }
  }
  return tree
}

export function FileTree() {
  const { currentPath, setCurrentPath, bookmarks } = useAppStore()
  const [treeData, setTreeData] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([])

  const loadTreeData = useCallback(async (dirPath: string): Promise<any[]> => {
    if (!window.electronAPI) return []
    try {
      const { showHiddenFiles } = useAppStore.getState()
      const items = await window.electronAPI.readDirectory(dirPath, showHiddenFiles)
      const nodes: any[] = []
      let fileLimit = 200
      for (const item of items) {
        if (nodes.length >= MAX_TREE_ITEMS) break
        if (item.isDirectory) {
          nodes.push({
            title: item.name,
            key: item.path,
            isLeaf: !item.hasSubDirectories,
            icon: <FolderOutlined style={{ color: 'var(--color-folder, #f59e0b)' }} />,
            path: item.path,
          })
        } else {
          if (fileLimit <= 0) continue
          fileLimit--
          nodes.push({
            title: item.name,
            key: item.path,
            isLeaf: true,
            icon: getFileIcon(item.extension),
            path: item.path,
          })
        }
      }
      return nodes
    } catch {
      return []
    }
  }, [])

  useEffect(() => {
    const loadInitialTree = async () => {
      if (!window.electronAPI) return
      setLoading(true)
      try {
        const disks = await window.electronAPI.getDiskInfo()
        const rootNodes = disks.map((disk: any) => ({
          title: disk.name,
          key: disk.path,
          isLeaf: false,
          icon: <DesktopOutlined style={{ color: 'var(--accent, #4f46e5)' }} />,
          path: disk.path,
        }))
        setTreeData(rootNodes)
      } catch (error) {
        console.error('[FileTree] Load error:', error)
      } finally {
        setLoading(false)
      }
    }
    loadInitialTree()
  }, [])

  const onLoadData = async (node: any): Promise<void> => {
    const children = await loadTreeData(node.path)
    node.children = children
    setTreeData((prev) => updateNodeChildren(prev, node.key, children))
  }

  const onSelect = (keys: React.Key[], info: any) => {
    if (info.node.path) {
      setCurrentPath(info.node.path)
      const rootPath = info.node.path.match(/^[a-zA-Z]:\\/)?.[0]
      if (rootPath && window.electronAPI) {
        const commonDirs = [
          rootPath,
          rootPath + 'Users',
          rootPath + 'Program Files',
          rootPath + 'Program Files (x86)',
          rootPath + 'Windows',
          rootPath + 'ProgramData',
          rootPath + 'Data',
        ]
        window.electronAPI.preloadTreeData(commonDirs).catch(() => {})
      }
    }
  }

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 24 }}>
        <Spin size="small" />
      </div>
    )
  }

  return (
    <div>
      {bookmarks.length > 0 && (
        <div style={{ marginBottom: 4 }}>
          <div style={{ padding: '10px 16px 6px', fontSize: 11, color: 'var(--text-tertiary, #94a3b8)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            快速访问
          </div>
          {bookmarks.map((bookmark) => (
            <div
              key={bookmark.id}
              onClick={() => {
                setCurrentPath(bookmark.path)
                const rootPath = bookmark.path.match(/^[a-zA-Z]:\\/)?.[0]
                if (rootPath && window.electronAPI) {
                  window.electronAPI.preloadTreeData([
                    rootPath,
                    rootPath + 'Users',
                    rootPath + 'Program Files',
                    rootPath + 'Program Files (x86)',
                    rootPath + 'Windows',
                    rootPath + 'ProgramData',
                    rootPath + 'Data',
                  ]).catch(() => {})
                }
              }}
              className={`fm-bookmark-item${currentPath === bookmark.path ? ' active' : ''}`}
            >
              <StarOutlined style={{ color: 'var(--color-folder, #f59e0b)', fontSize: 12 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {bookmark.name}
              </span>
            </div>
          ))}
          <div style={{ margin: '4px 12px', borderBottom: '1px solid var(--border-light, #e8ecf1)' }} />
        </div>
      )}
      <div style={{ padding: '10px 16px 6px', fontSize: 11, color: 'var(--text-tertiary, #94a3b8)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
        目录树
      </div>
      <div className="fm-tree-container">
        <Tree
          treeData={treeData}
          loadData={onLoadData as any}
          onSelect={onSelect}
          expandedKeys={expandedKeys}
          onExpand={(keys) => setExpandedKeys(keys)}
          showIcon
          defaultExpandParent={false}
          selectedKeys={[currentPath]}
          style={{ fontSize: 13, background: 'transparent' }}
        />
      </div>
    </div>
  )
}
