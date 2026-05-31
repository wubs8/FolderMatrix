import React, { useEffect, useCallback, useState } from 'react'
import { Table, Tag, Typography, Spin, message, Modal, Input, Dropdown, Image } from 'antd'
import {
  FolderOutlined,
  FileOutlined,
  MoreOutlined,
  StarOutlined,
  DeleteOutlined,
  EditOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  FileWordOutlined,
  FileExcelOutlined,
  FilePptOutlined,
  FileTextOutlined,
  FileZipOutlined,
  PlayCircleOutlined,
  AudioOutlined,
  CodeOutlined,
  EyeOutlined,
} from '@ant-design/icons'
import type { MenuProps } from 'antd'
import { useAppStore } from '../../store/index'
import { formatFileSize, formatDate } from '../../utils/index'
import { FileItem, SortConfig } from '@shared/types'

const { Text } = Typography

const sortArrow = (column: string, currentSort: SortConfig) => {
  if (currentSort.field !== column) {
    return <span style={{ fontSize: 10, color: 'var(--text-tertiary, #94a3b8)', marginLeft: 4, userSelect: 'none' }}>⇅</span>
  }
  return (
    <span style={{ fontSize: 10, color: 'var(--accent, #4f46e5)', marginLeft: 4, userSelect: 'none' }}>
      {currentSort.order === 'asc' ? '▲' : '▼'}
    </span>
  )
}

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

const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg', '.ico'])
const videoExtensions = new Set(['.mp4', '.avi', '.mkv', '.mov', '.wmv', '.flv'])

function getFileIcon(extension: string): React.ReactNode {
  return fileIconMap[extension] || <FileOutlined style={{ color: 'var(--text-tertiary, #94a3b8)' }} />
}

export function FileList() {
  const {
    currentPath,
    files,
    setFiles,
    isLoading,
    setLoading,
    sortConfig,
    setSortConfig,
    filterConfig,
    selectedFiles,
    toggleFileSelection,
    clearSelection,
    setCurrentPath,
    setContextMenuTarget,
    forceRefresh,
    refreshKey,
    isReadOnly,
    startupCalc,
  } = useAppStore()

  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; file: FileItem } | null>(null)
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null)
  const [previewVisible, setPreviewVisible] = useState(false)
  const [totalItems, setTotalItems] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSizeState, setPageSizeState] = useState(50)

  useEffect(() => {
    setCurrentPage(1)
  }, [currentPath])

  const loadFiles = useCallback(async () => {
    if (!currentPath || !window.electronAPI) return

    setLoading(true)
    try {
      const { showHiddenFiles } = useAppStore.getState()
      const items = await window.electronAPI.readDirectory(currentPath, showHiddenFiles)
      let result = sortItems(items, sortConfig)
      const hasFilters = filterConfig.keyword || filterConfig.fileTypes.length > 0 || filterConfig.dateRange || filterConfig.minSize !== null || filterConfig.maxSize !== null
      if (hasFilters) {
        result = filterItems(result, filterConfig)
        result = sortItems(result, sortConfig)
      }
      const offset = (currentPage - 1) * pageSizeState
      setFiles(result.slice(offset, offset + pageSizeState))
      setTotalItems(result.length)
    } catch (error) {
      message.error('加载目录失败: ' + String(error))
    } finally {
      setLoading(false)
    }
  }, [currentPath, filterConfig, sortConfig, setFiles, setLoading, currentPage, pageSizeState, refreshKey])

  useEffect(() => {
    loadFiles()
  }, [loadFiles])

  useEffect(() => {
    const handleClick = () => setContextMenu(null)
    window.addEventListener('click', handleClick)
    return () => window.removeEventListener('click', handleClick)
  }, [])

  const handleRowDoubleClick = (record: FileItem) => {
    if (record.isDirectory) {
      setCurrentPath(record.path)
    } else {
      window.electronAPI?.openFile(record.path)
    }
  }

  const handleRowClick = (record: FileItem) => {
    if (!record.isDirectory) {
      const ext = record.extension.toLowerCase()
      if (imageExtensions.has(ext)) {
        setPreviewFile(record)
        setPreviewVisible(true)
        return
      }
      if (videoExtensions.has(ext)) {
        setPreviewFile(record)
        setPreviewVisible(true)
        return
      }
    }
    toggleFileSelection(record.path)
  }

  const handleRowContextMenu = (e: React.MouseEvent, record: FileItem) => {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY, file: record })
  }

  const handleDelete = async (file: FileItem, permanent: boolean) => {
    if (!window.electronAPI) return

    Modal.confirm({
      title: '确认删除',
      content: (
        <div>
          <p>确定要删除以下项目吗？</p>
          <p style={{ fontWeight: 600 }}>{file.name}</p>
          <p style={{ color: '#888', fontSize: 12 }}>
            大小: {formatFileSize(file.size)} | 类型: {file.isDirectory ? '文件夹' : '文件'}
          </p>
        </div>
      ),
      okText: permanent ? '彻底删除' : '移入回收站',
      okType: permanent ? 'danger' : 'primary',
      cancelText: '取消',
      onOk: async () => {
        const result = await window.electronAPI!.deleteFile(file.path, permanent)
        if (!result.success) {
          message.error(result.message)
          return
        }
        const itemInfo = `"${file.name}" (${formatFileSize(file.size)}, ${file.isDirectory ? '文件夹' : '文件'})`
        message.loading({ content: `${itemInfo} 已${permanent ? '彻底删除' : '移入回收站'}，正在刷新...`, key: 'delete-refresh', duration: 0 })
        setFiles(files.filter((f) => f.path !== file.path))
        await forceRefresh()
        message.success({ content: `${itemInfo} 已${permanent ? '彻底删除' : '移入回收站'}`, key: 'delete-refresh', duration: 2 })
      },
    })
  }

  const handleRename = (file: FileItem) => {
    Modal.confirm({
      title: '重命名',
      content: (
        <Input
          defaultValue={file.name}
          id="rename-input"
          onPressEnter={async (e: any) => {
            const newName = e.target.value
            if (newName && newName !== file.name) {
              const result = await window.electronAPI!.renameFile(file.path, newName)
              if (!result.success) {
                message.error(result.message)
                return
              }
              message.loading({ content: `正在刷新...`, key: 'rename-refresh', duration: 0 })
              const updatedPath = file.path.replace(/[^\\/]+$/, newName)
              setFiles(files.map((f) => f.path === file.path ? { ...f, name: newName, path: updatedPath } : f))
              await forceRefresh()
              message.success({ content: `已重命名为 "${newName}"`, key: 'rename-refresh', duration: 2 })
            }
          }}
        />
      ),
      onOk: async () => {
        const input = document.getElementById('rename-input') as HTMLInputElement
        if (input && input.value && input.value !== file.name) {
          const result = await window.electronAPI!.renameFile(file.path, input.value)
          if (!result.success) {
            message.error(result.message)
            return
          }
          message.loading({ content: `正在刷新...`, key: 'rename-refresh', duration: 0 })
          const updatedPath = file.path.replace(/[^\\/]+$/, input.value)
          setFiles(files.map((f) => f.path === file.path ? { ...f, name: input.value, path: updatedPath } : f))
          await forceRefresh()
          message.success({ content: `已重命名为 "${input.value}"`, key: 'rename-refresh', duration: 2 })
        }
      },
    })
  }

  const handleAddBookmark = async (file: FileItem) => {
    if (!window.electronAPI) return
    const result = await window.electronAPI.addBookmark({
      name: file.name,
      path: file.path,
      order: 0,
    })
    const bookmarks = await window.electronAPI.getBookmarks()
    useAppStore.getState().setBookmarks(bookmarks)
    message.success('已添加到快速访问')
  }

  const getActionMenuItems = (record: FileItem): MenuProps['items'] => {
    const items: MenuProps['items'] = [
      {
        key: 'open',
        label: '打开',
        onClick: () => handleRowDoubleClick(record),
      },
      {
        key: 'openInExplorer',
        label: '在文件管理器中打开',
        onClick: () => window.electronAPI?.openInExplorer(record.path),
      },
      {
        key: 'bookmark',
        icon: <StarOutlined />,
        label: '添加到快速访问',
        onClick: () => handleAddBookmark(record),
      },
    ]

    if (!record.isDirectory) {
      const ext = record.extension.toLowerCase()
      if (imageExtensions.has(ext) || videoExtensions.has(ext)) {
        items.splice(1, 0, {
          key: 'preview',
          icon: <EyeOutlined />,
          label: '预览',
          onClick: () => {
            setPreviewFile(record)
            setPreviewVisible(true)
          },
        })
      }
    }

    if (!isReadOnly) {
      items.push(
        { type: 'divider' as const },
        {
          key: 'rename',
          icon: <EditOutlined />,
          label: '重命名',
          onClick: () => handleRename(record),
        },
        {
          key: 'delete',
          icon: <DeleteOutlined />,
          label: '删除',
          danger: true,
          onClick: () => handleDelete(record, false),
        },
      )
    }

    return items
  }

  const columns = [
    {
      title: <div style={{ display: 'flex', alignItems: 'center' }}>名称{sortArrow('name', sortConfig)}</div>,
      dataIndex: 'name',
      key: 'name',
      sorter: true,
      sortOrder: sortConfig.field === 'name' ? (sortConfig.order === 'asc' ? 'ascend' as const : 'descend' as const) : undefined,
      render: (text: string, record: FileItem) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {record.isDirectory ? (
            <FolderOutlined style={{ color: '#faad14', fontSize: 16 }} />
          ) : (
            getFileIcon(record.extension)
          )}
          <Text
            ellipsis={{ tooltip: text }}
            style={{ maxWidth: 400 }}
            strong={record.isDirectory}
          >
            {text}
          </Text>
          {record.tags.map((tag: any) => (
            <Tag key={tag.id} color={tag.color} style={{ fontSize: 11, lineHeight: '18px' }}>
              {tag.name}
            </Tag>
          ))}
        </div>
      ),
    },
    {
      title: <div style={{ display: 'flex', alignItems: 'center' }}>大小{sortArrow('size', sortConfig)}</div>,
      dataIndex: 'size',
      key: 'size',
      width: 100,
      sorter: !startupCalc.isCalculating,
      sortOrder: sortConfig.field === 'size' ? (sortConfig.order === 'asc' ? 'ascend' as const : 'descend' as const) : undefined,
      render: (size: number, record: FileItem) =>
        record.isDirectory ? (size > 0 ? formatFileSize(size) : '-') : formatFileSize(size),
    },
    {
      title: <div style={{ display: 'flex', alignItems: 'center' }}>修改日期{sortArrow('modifiedAt', sortConfig)}</div>,
      dataIndex: 'modifiedAt',
      key: 'modifiedAt',
      width: 120,
      sorter: true,
      sortOrder: sortConfig.field === 'modifiedAt' ? (sortConfig.order === 'asc' ? 'ascend' as const : 'descend' as const) : undefined,
      render: (date: string) => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {formatDate(date)}
        </Text>
      ),
    },
    {
      title: <div style={{ display: 'flex', alignItems: 'center' }}>类型{sortArrow('type', sortConfig)}</div>,
      dataIndex: 'extension',
      key: 'extension',
      width: 80,
      sorter: true,
      sortOrder: sortConfig.field === 'type' ? (sortConfig.order === 'asc' ? 'ascend' as const : 'descend' as const) : undefined,
      render: (ext: string, record: FileItem) =>
        record.isDirectory ? '文件夹' : ext || '文件',
    },
    {
      title: '',
      key: 'actions',
      width: 50,
      render: (_: any, record: FileItem) => (
        <Dropdown
          menu={{ items: getActionMenuItems(record) }}
          trigger={['click']}
        >
          <MoreOutlined style={{ cursor: 'pointer', color: '#888' }} />
        </Dropdown>
      ),
    },
  ]

  const handleTableChange = (pagination: any, _filters: any, sorter: any) => {
    if (pagination.current !== currentPage || pagination.pageSize !== pageSizeState) {
      setCurrentPage(pagination.current)
      setPageSizeState(pagination.pageSize)
      useAppStore.getState().resetSelectAllFlag()
    }
    const field = sorter.field || sortConfig.field
    if (field) {
      let currentOrder: 'asc' | 'desc'
      if (sorter.order === 'ascend') {
        currentOrder = 'asc'
        setSortConfig({ field, order: 'asc' })
      } else if (sorter.order === 'descend') {
        currentOrder = 'desc'
        setSortConfig({ field, order: 'desc' })
      } else {
        currentOrder = 'asc'
        setSortConfig({ field, order: 'asc' })
      }
      if (field === 'size' && window.electronAPI) {
        const { files: allFiles } = useAppStore.getState()
        const folderPaths = allFiles.filter((f) => f.isDirectory).map((f) => f.path)
        if (folderPaths.length > 0) {
          window.electronAPI.calculateFolderSizes(folderPaths).then((sizes: Record<string, number>) => {
            const store = useAppStore.getState()
            store.updateFileSizes(sizes)
            const updatedFiles = useAppStore.getState().files
            if (updatedFiles.length > 0) {
              const sorted = sortItems(updatedFiles, { field, order: currentOrder })
              const offset = (currentPage - 1) * pageSizeState
              store.setFiles(sorted.slice(offset, offset + pageSizeState))
            }
          })
        }
      }
    }
  }

  const renderPreviewContent = () => {
    if (!previewFile) return null
    const ext = previewFile.extension.toLowerCase()

    if (imageExtensions.has(ext)) {
      return (
        <Image
          src={`file://${previewFile.path}`}
          style={{ maxWidth: '100%', maxHeight: '70vh' }}
          preview={false}
          fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
        />
      )
    }

    if (videoExtensions.has(ext)) {
      return (
        <video
          controls
          style={{ maxWidth: '100%', maxHeight: '70vh' }}
          onError={() => message.warning('视频加载失败，可能格式不受支持')}
        >
          <source src={`file://${previewFile.path}`} />
        </video>
      )
    }

    return <div style={{ padding: 40, textAlign: 'center', color: '#888' }}>暂不支持预览此文件格式</div>
  }

  return (
    <div style={{ height: '100%', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      {isReadOnly && (
        <div
          style={{
            padding: '6px 16px',
            background: '#fff7e6',
            borderBottom: '1px solid #ffd591',
            color: '#d46b08',
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span style={{ fontWeight: 600 }}>🔒</span>
          <span>系统盘(C:) 为只读保护模式，仅可查看和搜索，禁止新建、删除、重命名、移动等写操作</span>
        </div>
      )}
      {contextMenu && (
        <Dropdown
          open
          trigger={['contextMenu']}
          menu={{ items: getActionMenuItems(contextMenu.file) }}
          overlayStyle={{
            position: 'fixed',
            left: contextMenu.x,
            top: contextMenu.y,
          }}
        >
          <div />
        </Dropdown>
      )}
      {isLoading ? (
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: 200,
          }}
        >
          <Spin />
        </div>
      ) : (
        <Table
          dataSource={files}
          columns={columns}
          rowKey="path"
          pagination={{
            current: currentPage,
            pageSize: pageSizeState,
            total: totalItems,
            showSizeChanger: true,
            pageSizeOptions: ['50', '100', '200'],
            showTotal: (total, range) => `${range[0]}-${range[1]} / 共 ${total} 项`,
          }}
          size="small"
          onChange={handleTableChange}
          showSorterTooltip={false}
          scroll={{ y: 'calc(100vh - 200px)' }}
          rowClassName={(record) => {
            const classes = []
            if (selectedFiles.has(record.path)) classes.push('selected-file-row')
            return classes.join(' ')
          }}
          onRow={(record) => ({
            onDoubleClick: () => handleRowDoubleClick(record),
            onContextMenu: (e) => handleRowContextMenu(e, record),
            onClick: () => handleRowClick(record),
            style: {
              cursor: 'pointer',
            },
          })}
          locale={{
            emptyText: (
              <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-tertiary, #94a3b8)', fontSize: 14 }}>
                此目录为空
              </div>
            ),
          }}
          style={{ flex: 1 }}
        />
      )}

      <Modal
        title={previewFile?.name || '预览'}
        open={previewVisible}
        onCancel={() => { setPreviewVisible(false); setPreviewFile(null) }}
        footer={null}
        width="80%"
        style={{ maxWidth: 900 }}
        destroyOnClose
      >
        {renderPreviewContent()}
      </Modal>
    </div>
  )
}

function filterItems(items: FileItem[], filter: any): FileItem[] {
  let result = items

  if (filter.keyword) {
    const keyword = filter.keyword.toLowerCase()
    result = result.filter((item) => item.name.toLowerCase().includes(keyword))
  }

  if (filter.fileTypes.length > 0) {
    result = result.filter((item) => {
      if (item.isDirectory) return true
      return filter.fileTypes.includes(item.extension)
    })
  }

  if (filter.dateRange) {
    const [start, end] = filter.dateRange
    result = result.filter((item) => {
      return item.modifiedAt >= start && item.modifiedAt <= end
    })
  }

  if (filter.minSize !== null) {
    result = result.filter((item) => item.size >= filter.minSize!)
  }

  if (filter.maxSize !== null) {
    result = result.filter((item) => item.size <= filter.maxSize!)
  }

  return result
}

function sortItems(items: FileItem[], sort: any): FileItem[] {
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
