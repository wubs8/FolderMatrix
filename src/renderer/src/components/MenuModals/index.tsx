import React, { useEffect, useState, useCallback, useRef } from 'react'
import { Modal, Tabs, List, Button, Tag, Space, Progress, Typography, Empty, message, Input, ColorPicker, Select, Popconfirm } from 'antd'
import { FolderOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import { useAppStore } from '../../store/index'
import { Tag as TagType, TagCategory, FolderTemplate, StructureSnapshot, ScanProgress, StartupCalcProgress } from '@shared/types'
import { LogPanel } from '../LogPanel/index'
import { ThemeSettings } from '../ThemeSettings/index'

const { Text, Title } = Typography

export function MenuModals() {
  const { currentPath, scanProgress, setScanProgress } = useAppStore()

  const [aboutOpen, setAboutOpen] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  const [themeOpen, setThemeOpen] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [tagOpen, setTagOpen] = useState(false)
  const [templateOpen, setTemplateOpen] = useState(false)
  const [snapshotOpen, setSnapshotOpen] = useState(false)

  const [tags, setTags] = useState<TagType[]>([])
  const [categories, setCategories] = useState<TagCategory[]>([])
  const [templates, setTemplates] = useState<FolderTemplate[]>([])
  const [snapshots, setSnapshots] = useState<StructureSnapshot[]>([])

  const [newCategoryName, setNewCategoryName] = useState('')
  const [newCategoryColor, setNewCategoryColor] = useState('#1677ff')
  const [editTagName, setEditTagName] = useState('')
  const [editTagColor, setEditTagColor] = useState('#1677ff')
  const [editTagCategory, setEditTagCategory] = useState<string | undefined>(undefined)
  const [templateName, setTemplateName] = useState('')
  const [templateDesc, setTemplateDesc] = useState('')
  const [snapshotName, setSnapshotName] = useState('')
  const [appliedTemplate, setAppliedTemplate] = useState(false)

  const eventRegistered = useRef(false)

  const loadTags = useCallback(async () => {
    if (!window.electronAPI) return
    try {
      const [loadedTags, loadedCategories] = await Promise.all([
        window.electronAPI.getTags(),
        window.electronAPI.getTagCategories(),
      ])
      setTags(loadedTags)
      setCategories(loadedCategories)
    } catch { /* ignore */ }
  }, [])

  const loadTemplates = useCallback(async () => {
    if (!window.electronAPI) return
    try {
      setTemplates(await window.electronAPI.getTemplates())
    } catch { /* ignore */ }
  }, [])

  const loadSnapshots = useCallback(async () => {
    if (!window.electronAPI || !currentPath) return
    try {
      setSnapshots(await window.electronAPI.getSnapshots(currentPath))
    } catch { /* ignore */ }
  }, [currentPath])

  useEffect(() => {
    if (eventRegistered.current || !window.electronAPI) return
    eventRegistered.current = true

    const api = window.electronAPI

    api.onMenuEvent('menu:logPanel', () => setLogOpen(true))
    api.onMenuEvent('menu:themeSettings', () => setThemeOpen(true))
    api.onMenuEvent('menu:about', () => setAboutOpen(true))
    api.onMenuEvent('menu:scanDirectory', () => {
      setScanOpen(true)
      if (currentPath) {
        api.scanDirectory(currentPath).catch(() => {})
      }
    })
    api.onMenuEvent('menu:categorySettings', () => { loadTags(); setCategoryOpen(true) })
    api.onMenuEvent('menu:tagManager', () => { loadTags(); setTagOpen(true) })
    api.onMenuEvent('menu:templateManager', () => { loadTemplates(); setTemplateOpen(true) })
    api.onMenuEvent('menu:snapshotManager', () => { loadSnapshots(); setSnapshotOpen(true) })

    api.onMenuEvent('menu:newFolder', () => {
      if (!currentPath) { message.warning('请先选择一个目标目录'); return }
      Modal.confirm({
        title: '新建文件夹',
        content: <Input defaultValue="新建文件夹" id="menu-new-folder-input" />,
        onOk: async () => {
          const input = document.getElementById('menu-new-folder-input') as HTMLInputElement
          if (input && input.value) {
            const result = await api.createFolder(currentPath, input.value)
            if (!result.success) { message.error(result.message); return }
            message.success(`文件夹 "${input.value}" 创建成功`)
            useAppStore.getState().forceRefresh()
          }
        },
      })
    })
    api.onMenuEvent('menu:newFile', () => {
      if (!currentPath) { message.warning('请先选择一个目标目录'); return }
      Modal.confirm({
        title: '新建文件',
        content: <Input defaultValue="新建文件.txt" id="menu-new-file-input" />,
        onOk: async () => {
          const input = document.getElementById('menu-new-file-input') as HTMLInputElement
          if (input && input.value) {
            const result = await api.createFile(currentPath, input.value)
            if (!result.success) { message.error(result.message); return }
            message.success(`文件 "${input.value}" 创建成功`)
            useAppStore.getState().forceRefresh()
          }
        },
      })
    })

    api.onMenuEvent('view:refresh', () => {
      useAppStore.getState().forceRefresh()
    })
    api.onMenuEvent('view:change', (_viewMode: string) => {
      useAppStore.getState().setViewMode(_viewMode as any)
    })

    api.onMenuEvent('menu:editCopy', () => {
      const { selectedFiles } = useAppStore.getState()
      if (selectedFiles.size === 0) { message.warning('请先选择要复制的文件'); return }
      const paths = Array.from(selectedFiles)
      api.copyToClipboard(paths, false)
      message.success(`已复制 ${paths.length} 项到剪贴板`)
    })
    api.onMenuEvent('menu:editCut', () => {
      const { selectedFiles } = useAppStore.getState()
      if (selectedFiles.size === 0) { message.warning('请先选择要剪切的文件'); return }
      const paths = Array.from(selectedFiles)
      api.copyToClipboard(paths, true)
      message.success(`已剪切 ${paths.length} 项到剪贴板`)
    })
    api.onMenuEvent('menu:editPaste', async () => {
      const { currentPath: path } = useAppStore.getState()
      if (!path) { message.warning('请先选择目标目录'); return }
      const result = await api.pasteFiles(path)
      if (result.success) {
        message.success(result.message)
        useAppStore.getState().forceRefresh()
      } else {
        if (result.message !== '用户取消') {
          message.error(result.message)
        }
      }
    })
    api.onMenuEvent('menu:editSelectAll', () => {
      const { viewMode, selectAll, deselectAll, selectedFiles, files, markSelectAllTriggered } = useAppStore.getState()
      if (viewMode !== 'list') return
      if (selectedFiles.size === files.length && files.length > 0) {
        deselectAll()
      } else {
        selectAll()
        markSelectAllTriggered()
      }
    })

    api.onScanProgress((progress: ScanProgress) => {
      setScanProgress(progress)
    })

    api.onStartupCalcProgress((progress: StartupCalcProgress) => {
      const store = useAppStore.getState()
      store.setStartupCalc(progress)
      if (!progress.isCalculating && progress.finished) {
        message.success('所有磁盘文件夹大小计算完成', 3)
        api.beep()
      } else if (progress.isCalculating && Object.keys(progress.dirsCalculated).length > 0) {
        const currentPath = store.currentPath
        if (currentPath) {
          const relevant: Record<string, number> = {}
          for (const [dirPath, size] of Object.entries(progress.dirsCalculated)) {
            if (dirPath.startsWith(currentPath)) {
              relevant[dirPath] = size as number
            }
          }
          if (Object.keys(relevant).length > 0) {
            store.updateFileSizes(relevant)
          }
        }
      }
    })

    return () => {
      api.removeMenuEventListener('menu:logPanel')
      api.removeMenuEventListener('menu:themeSettings')
      api.removeMenuEventListener('menu:about')
      api.removeMenuEventListener('menu:scanDirectory')
      api.removeMenuEventListener('menu:categorySettings')
      api.removeMenuEventListener('menu:tagManager')
      api.removeMenuEventListener('menu:templateManager')
      api.removeMenuEventListener('menu:snapshotManager')
      api.removeMenuEventListener('menu:newFolder')
      api.removeMenuEventListener('menu:newFile')
      api.removeMenuEventListener('view:refresh')
      api.removeMenuEventListener('view:change')
      api.removeMenuEventListener('menu:editCopy')
      api.removeMenuEventListener('menu:editCut')
      api.removeMenuEventListener('menu:editPaste')
      api.removeMenuEventListener('menu:editSelectAll')
      api.removeScanProgressListener()
      api.removeStartupCalcProgressListener()
      eventRegistered.current = false
    }
  }, [currentPath, loadTags, loadTemplates, loadSnapshots, setScanProgress])

  const handleScanClose = () => {
    setScanOpen(false)
    if (window.electronAPI) {
      window.electronAPI.stopScan().catch(() => {})
    }
  }

  const handleAddCategory = async () => {
    if (!window.electronAPI || !newCategoryName.trim()) return
    try {
      const result = await window.electronAPI.addTagCategory({
        name: newCategoryName.trim(),
        color: newCategoryColor,
        parentId: null,
        children: [],
      })
      if (result) {
        message.success(`分类 "${newCategoryName}" 已创建`)
        setNewCategoryName('')
        loadTags()
      }
    } catch { message.error('创建分类失败') }
  }

  const handleRemoveCategory = async (categoryId: string) => {
    if (!window.electronAPI) return
    try {
      await window.electronAPI.removeTagCategory(categoryId)
      message.success('分类已删除')
      loadTags()
    } catch { message.error('删除分类失败') }
  }

  const handleAddTag = async () => {
    if (!window.electronAPI || !editTagName.trim()) return
    try {
      await window.electronAPI.addTag({
        name: editTagName.trim(),
        color: editTagColor,
        categoryId: editTagCategory || '',
      })
      message.success(`标签 "${editTagName}" 已创建`)
      setEditTagName('')
      loadTags()
    } catch { message.error('创建标签失败') }
  }

  const handleRemoveTag = async (tagId: string) => {
    if (!window.electronAPI) return
    try {
      await window.electronAPI.removeTag(tagId)
      message.success('标签已删除')
      loadTags()
    } catch { message.error('删除标签失败') }
  }

  const handleSaveTemplate = async () => {
    if (!window.electronAPI || !templateName.trim() || !currentPath) return
    try {
      const tree = await window.electronAPI.getDirectoryTree(currentPath)
      await window.electronAPI.saveTemplate({
        name: templateName.trim(),
        description: templateDesc.trim(),
        structure: tree,
      })
      message.success(`模板 "${templateName}" 已保存`)
      setTemplateName('')
      setTemplateDesc('')
      loadTemplates()
    } catch { message.error('保存模板失败') }
  }

  const handleApplyTemplate = async (templateId: string) => {
    if (!window.electronAPI || !currentPath) return
    if (appliedTemplate) return
    setAppliedTemplate(true)
    try {
      const result = await window.electronAPI.applyTemplate(templateId, currentPath)
      if (result.success) {
        message.success(result.message)
      } else {
        message.error(result.message)
      }
    } catch { message.error('应用模板失败') }
    finally { setAppliedTemplate(false) }
  }

  const handleDeleteTemplate = async (templateId: string) => {
    if (!window.electronAPI) return
    try {
      await window.electronAPI.deleteTemplate(templateId)
      message.success('模板已删除')
      loadTemplates()
    } catch { message.error('删除模板失败') }
  }

  const handleCreateSnapshot = async () => {
    if (!window.electronAPI || !snapshotName.trim() || !currentPath) return
    try {
      await window.electronAPI.createSnapshot(snapshotName.trim(), currentPath)
      message.success(`快照 "${snapshotName}" 已创建`)
      setSnapshotName('')
      loadSnapshots()
    } catch { message.error('创建快照失败') }
  }

  const handleDeleteSnapshot = async (snapshotId: string) => {
    if (!window.electronAPI) return
    try {
      await window.electronAPI.deleteSnapshot(snapshotId)
      message.success('快照已删除')
      loadSnapshots()
    } catch { message.error('删除快照失败') }
  }

  const renderScanContent = () => {
    const p = scanProgress
    if (!p || p.total === 0) {
      return (
        <div style={{ textAlign: 'center', padding: 24 }}>
          <Text type="secondary">正在准备扫描...</Text>
        </div>
      )
    }
    const percent = p.total > 0 ? Math.min(100, Math.round((p.scanned / p.total) * 100)) : 0
    return (
      <div>
        <Progress percent={percent} status={p.isScanning ? 'active' : 'success'} />
        <div style={{ marginTop: 8, color: '#888', fontSize: 13 }}>
          <div>已扫描: {p.scanned} / {p.total} 项</div>
          <div style={{ marginTop: 4, wordBreak: 'break-all' }}>当前: {p.current || '-'}</div>
        </div>
      </div>
    )
  }

  const renderCategoryContent = () => (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', gap: 8, alignItems: 'center' }}>
        <Input
          placeholder="分类名称"
          value={newCategoryName}
          onChange={(e) => setNewCategoryName(e.target.value)}
          style={{ width: 180 }}
          size="small"
        />
        <ColorPicker
          value={newCategoryColor}
          onChange={(color) => setNewCategoryColor(color.toHexString())}
          size="small"
        />
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={handleAddCategory}
          size="small"
          disabled={!newCategoryName.trim()}
        >
          添加分类
        </Button>
      </div>
      {categories.length === 0 ? (
        <Empty description="暂无分类" />
      ) : (
        <List
          dataSource={categories}
          renderItem={(cat) => (
            <List.Item
              actions={[
                <Popconfirm
                  key="delete"
                  title="确定删除此分类？所属标签将变为未分类"
                  onConfirm={() => handleRemoveCategory(cat.id)}
                >
                  <Button type="text" danger icon={<DeleteOutlined />} size="small" />
                </Popconfirm>,
              ]}
            >
              <Tag color={cat.color}>{cat.name}</Tag>
              <Text style={{ marginLeft: 8, fontSize: 12, color: '#888' }}>
                {tags.filter((t) => t.categoryId === cat.id).length} 个标签
              </Text>
            </List.Item>
          )}
        />
      )}
    </div>
  )

  const renderTagContent = () => (
    <Tabs
      items={[
        {
          key: 'add',
          label: '添加标签',
          children: (
            <div>
              <Space direction="vertical" style={{ width: '100%' }}>
                <Input
                  placeholder="标签名称"
                  value={editTagName}
                  onChange={(e) => setEditTagName(e.target.value)}
                  size="small"
                />
                <Space>
                  <ColorPicker
                    value={editTagColor}
                    onChange={(color) => setEditTagColor(color.toHexString())}
                    size="small"
                  />
                  <Select
                    placeholder="所属分类（可选）"
                    allowClear
                    value={editTagCategory}
                    onChange={setEditTagCategory}
                    style={{ width: 180 }}
                    size="small"
                    options={categories.map((c) => ({ label: c.name, value: c.id }))}
                  />
                </Space>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={handleAddTag}
                  size="small"
                  disabled={!editTagName.trim()}
                >
                  添加标签
                </Button>
              </Space>
            </div>
          ),
        },
        {
          key: 'list',
          label: '管理标签',
          children: (
            <div>
              {tags.length === 0 ? (
                <Empty description="暂无标签" />
              ) : (
                <List
                  dataSource={tags}
                  renderItem={(tag) => (
                    <List.Item
                      actions={[
                        <Popconfirm
                          key="delete"
                          title="确定删除此标签？"
                          onConfirm={() => handleRemoveTag(tag.id)}
                        >
                          <Button type="text" danger icon={<DeleteOutlined />} size="small" />
                        </Popconfirm>,
                      ]}
                    >
                      <Tag color={tag.color}>{tag.name}</Tag>
                      {tag.categoryId && (
                        <Text style={{ fontSize: 12, color: '#888' }}>
                          分类: {categories.find((c) => c.id === tag.categoryId)?.name || '未知'}
                        </Text>
                      )}
                    </List.Item>
                  )}
                />
              )}
            </div>
          ),
        },
      ]}
    />
  )

  const renderTemplateContent = () => (
    <div>
      <div style={{ marginBottom: 16, padding: 12, background: '#fafafa', borderRadius: 6 }}>
        <Title level={5} style={{ marginTop: 0 }}>保存当前目录结构为模板</Title>
        <Space direction="vertical" style={{ width: '100%' }}>
          <Input
            placeholder="模板名称"
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            size="small"
          />
          <Input
            placeholder="模板描述（可选）"
            value={templateDesc}
            onChange={(e) => setTemplateDesc(e.target.value)}
            size="small"
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleSaveTemplate}
            size="small"
            disabled={!templateName.trim() || !currentPath}
          >
            保存为模板
          </Button>
        </Space>
      </div>
      {templates.length === 0 ? (
        <Empty description="暂无模板" />
      ) : (
        <List
          dataSource={templates}
          renderItem={(tmpl) => (
            <List.Item
              actions={[
                <Button
                  key="apply"
                  type="link"
                  size="small"
                  onClick={() => handleApplyTemplate(tmpl.id)}
                  disabled={!currentPath}
                >
                  应用
                </Button>,
                <Popconfirm
                  key="delete"
                  title="确定删除此模板？"
                  onConfirm={() => handleDeleteTemplate(tmpl.id)}
                >
                  <Button type="text" danger icon={<DeleteOutlined />} size="small" />
                </Popconfirm>,
              ]}
            >
              <List.Item.Meta
                title={tmpl.name}
                description={
                  <div>
                    {tmpl.description && <div>{tmpl.description}</div>}
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      创建: {tmpl.createdAt} | 更新: {tmpl.updatedAt}
                    </Text>
                  </div>
                }
              />
            </List.Item>
          )}
        />
      )}
    </div>
  )

  const renderSnapshotContent = () => (
    <div>
      <div style={{ marginBottom: 16, padding: 12, background: '#fafafa', borderRadius: 6 }}>
        <Title level={5} style={{ marginTop: 0 }}>为当前目录创建结构快照</Title>
        <Space>
          <Input
            placeholder="快照名称"
            value={snapshotName}
            onChange={(e) => setSnapshotName(e.target.value)}
            size="small"
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleCreateSnapshot}
            size="small"
            disabled={!snapshotName.trim() || !currentPath}
          >
            创建快照
          </Button>
        </Space>
      </div>
      {snapshots.length === 0 ? (
        <Empty description="当前目录暂无快照" />
      ) : (
        <List
          dataSource={snapshots}
          renderItem={(snap) => (
            <List.Item
              actions={[
                <Popconfirm
                  key="delete"
                  title="确定删除此快照？"
                  onConfirm={() => handleDeleteSnapshot(snap.id)}
                >
                  <Button type="text" danger icon={<DeleteOutlined />} size="small" />
                </Popconfirm>,
              ]}
            >
              <List.Item.Meta
                avatar={<FolderOutlined style={{ fontSize: 20, color: '#faad14' }} />}
                title={snap.name}
                description={
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    路径: {snap.path} | 创建: {snap.createdAt}
                  </Text>
                }
              />
            </List.Item>
          )}
        />
      )}
    </div>
  )

  return (
    <>
      <Modal
        title="日志监控面板"
        open={logOpen}
        onCancel={() => setLogOpen(false)}
        footer={<Button onClick={() => setLogOpen(false)}>关闭</Button>}
        width={860}
        bodyStyle={{ height: 520, padding: '16px 20px' }}
        destroyOnClose
      >
        <LogPanel />
      </Modal>

      <Modal
        title="主题与背景设置"
        open={themeOpen}
        onCancel={() => setThemeOpen(false)}
        footer={<Button onClick={() => setThemeOpen(false)}>关闭</Button>}
        width={480}
        destroyOnClose
      >
        <ThemeSettings onClose={() => setThemeOpen(false)} />
      </Modal>

      <Modal
        title="关于 FolderMatrix"
        open={aboutOpen}
        onCancel={() => setAboutOpen(false)}
        footer={<Button onClick={() => setAboutOpen(false)}>关闭</Button>}
        width={560}
      >
        <div style={{ textAlign: 'center', padding: '20px 0 8px' }}>
          <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--accent, #4f46e5)', marginBottom: 2 }}>FolderMatrix</div>
          <Text type="secondary" style={{ fontSize: 14 }}>多维磁盘文件夹结构管理系统</Text>
        </div>

        <div style={{
          margin: '16px 0',
          padding: '16px 20px',
          background: 'var(--bg-secondary, #f8f9fc)',
          borderRadius: 8,
          fontSize: 13,
          lineHeight: 2,
          color: '#444',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span><Text strong>版本号：</Text>v2.1.0</span>
            <span><Text strong>构建日期：</Text>2025-05-30</span>
          </div>
          <div><Text strong>技术栈：</Text>Electron 33 + React 18 + TypeScript + Vite 6 + Ant Design 5 + Zustand</div>
          <div><Text strong>运行环境：</Text>Windows / macOS / Linux</div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <Title level={5} style={{ marginBottom: 8, fontSize: 14 }}>核心功能</Title>
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px 16px',
            fontSize: 13,
            lineHeight: 1.8,
            color: '#444',
          }}>
            <div>• 多视图文件浏览（列表/树状/放射图/空间占比/分类标签）</div>
            <div>• 目录树导航与磁盘快速切换</div>
            <div>• 文件排序（名称/大小/类型/修改日期）</div>
            <div>• 系统/隐藏文件过滤开关</div>
            <div>• 文件搜索与实时筛选</div>
            <div>• 文件/文件夹新建、删除、重命名、移动</div>
            <div>• 文件剪贴板操作（复制/剪切/粘贴）</div>
            <div>• 全选与取消全选（智能状态管理）</div>
            <div>• 文件夹大小计算与缓存</div>
            <div>• 分类标签管理（自定义分类与标签）</div>
            <div>• 目录结构模板（保存/应用/管理）</div>
            <div>• 结构快照（记录目录状态变化历史）</div>
            <div>• 空间占比图（Treemap 可视化）</div>
            <div>• 放射状思维导图（交互式节点展开）</div>
            <div>• 后台磁盘扫描与文件变更监听</div>
            <div>• 面包屑导航与历史前进/后退</div>
            <div>• 完整主题系统（9 套预设 + 自定义颜色）</div>
            <div>• 背景图片上传与三层毛玻璃效果</div>
            <div>• 日志监控面板（实时操作追踪）</div>
            <div>• 窗口透明度控制</div>
          </div>
        </div>

        <div style={{ marginBottom: 8 }}>
          <Title level={5} style={{ marginBottom: 6, fontSize: 14 }}>v2.1.0 更新内容</Title>
          <div style={{
            padding: '12px 16px',
            background: 'var(--accent-bg, #eef0ff)',
            borderRadius: 8,
            fontSize: 12.5,
            lineHeight: 1.9,
            color: '#444',
          }}>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>完整主题系统</Text> — 9 套预设主题（浅色/深色/macOS/Solarized/Catppuccin/One Dark/Nord/高对比度/Vaporwave）+ 自定义颜色，配置持久化</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>三层玻璃质感引擎</Text> — 背景层（filter:blur + opacity）、UI 层（backdrop-filter）、卡片层（backdrop-filter）独立控制，参考 04.html 实现</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>背景图片上传</Text> — 上传/移除背景图片，支持压缩处理，与毛玻璃效果深度融合</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>日志监控面板</Text> — 基于 Winston 的完整日志系统，四级过滤，实时轮询，文件目录打开</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>窗口透明度控制</Text> — BrowserWindow.setOpacity IPC，滑块范围 30%-100%，退出保存下次恢复</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>UI 底色与背景底色分离</Text> — 修正 --bg-primary 从 bgColor 派生，--bg-secondary 从 uiBaseColor 派生，互不干扰</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>强调色全面生效</Text> — 添加 --accent CSS 变量，修正主按钮、选中态、高亮条颜色跟随</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>新建操作提示反馈</Text> — 工具栏新建文件夹/文件显示成功/失败消息提示</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>面包屑路径修正</Text> — 显示完整路径段（含盘符），点击跳转正确 Windows 路径</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>UI 全面升级</Text> — 现代生产力工具设计语言，CSS 变量体系，磨砂玻璃效果，统一主题色 #4f46e5</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>项目架构重构</Text> — 三层架构（main/renderer/shared），IPC 通信层分离，Zustand 状态管理</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>新增放射状思维导图</Text> — 交互式节点展开、深度控制、自定义渲染、固定图例</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>树状视图增强</Text> — 支持文件显示、状态保持、懒加载、移除冗余UI</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>分类管理系统</Text> — 分类设置、标签管理、模板管理、结构快照</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>排序与选择优化</Text> — 箭头循环逻辑、刷新保持排序、智能全选/取消全选</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>后台扫描系统</Text> — 全量/增量/按需三种扫描模式，90天历史数据清理</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>搜索框样式修正</Text> — 双层圆角胶囊改为标准直角矩形</div>
            <div><Text strong style={{ color: 'var(--accent, #4f46e5)' }}>开发者工具</Text> — 默认关闭，F12 快捷键开关</div>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: 8, fontSize: 12, color: '#999' }}>
          面向注重文件管理规范性的桌面级磁盘目录管理工具
        </div>
      </Modal>

      <Modal
        title="扫描目录"
        open={scanOpen}
        onCancel={handleScanClose}
        footer={<Button onClick={handleScanClose}>关闭</Button>}
        width={480}
        destroyOnClose
      >
        <div style={{ padding: '8px 0' }}>
          <div style={{ marginBottom: 12 }}>
            <Text>正在扫描: </Text>
            <Text code>{currentPath || '-'}</Text>
          </div>
          {renderScanContent()}
        </div>
      </Modal>

      <Modal
        title="分类设置"
        open={categoryOpen}
        onCancel={() => setCategoryOpen(false)}
        footer={<Button onClick={() => setCategoryOpen(false)}>关闭</Button>}
        width={520}
        destroyOnClose
      >
        {renderCategoryContent()}
      </Modal>

      <Modal
        title="管理标签"
        open={tagOpen}
        onCancel={() => setTagOpen(false)}
        footer={<Button onClick={() => setTagOpen(false)}>关闭</Button>}
        width={520}
        destroyOnClose
      >
        {renderTagContent()}
      </Modal>

      <Modal
        title="模板管理"
        open={templateOpen}
        onCancel={() => setTemplateOpen(false)}
        footer={<Button onClick={() => setTemplateOpen(false)}>关闭</Button>}
        width={600}
        destroyOnClose
      >
        {renderTemplateContent()}
      </Modal>

      <Modal
        title="结构快照"
        open={snapshotOpen}
        onCancel={() => setSnapshotOpen(false)}
        footer={<Button onClick={() => setSnapshotOpen(false)}>关闭</Button>}
        width={600}
        destroyOnClose
      >
        {renderSnapshotContent()}
      </Modal>
    </>
  )
}
