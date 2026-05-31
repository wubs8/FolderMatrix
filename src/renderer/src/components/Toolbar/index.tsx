import React, { useEffect, useState, useCallback } from 'react'
import { Segmented, Input, Button, Switch, Tooltip, Dropdown, Space, Progress, Typography, message } from 'antd'
import {
  LeftOutlined,
  RightOutlined,
  VerticalAlignTopOutlined,
  ReloadOutlined,
  SearchOutlined,
  PlusOutlined,
  EyeOutlined,
  UnorderedListOutlined,
  ApartmentOutlined,
  PieChartOutlined,
  TagsOutlined,
  AppstoreAddOutlined,
  FileAddOutlined,
  FolderAddOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons'
import { useAppStore } from '../../store/index'
import { Breadcrumb } from '../Breadcrumb/index'

const { Text } = Typography

export function Toolbar() {
  const {
    currentPath,
    history,
    historyIndex,
    setCurrentPath,
    navigateBack,
    navigateForward,
    navigateUp,
    refresh,
    viewMode,
    setViewMode,
    showHiddenFiles,
    toggleShowHiddenFiles,
    isReadOnly,
    selectedFiles,
    clearSelection,
    startupCalc,
    isLoading,
  } = useAppStore()

  const [searchText, setSearchText] = useState('')

  const currentStep = startupCalc?.phase === 'detecting'
    ? `正在检测 ${startupCalc.currentDisk || ''}...`
    : startupCalc?.phase === 'scanning'
      ? `正在扫描 ${startupCalc.currentDir || ''}...`
      : ''
  const progressPercent = startupCalc?.total > 0
    ? Math.round((startupCalc.completed / startupCalc.total) * 100)
    : 0

  const handleSearch = useCallback((value: string) => {
    setSearchText(value)
    useAppStore.getState().setFilterConfig({ keyword: value })
  }, [])

  const handleNewFolder = async () => {
    if (!currentPath) { message.warning('请先选择一个目标目录'); return }
    if (!window.electronAPI) { message.error('系统接口不可用'); return }
    try {
      const result = await window.electronAPI.createFolder(currentPath, '新建文件夹')
      if (result.success) {
        message.success('文件夹 "新建文件夹" 已创建')
        useAppStore.getState().forceRefresh()
      } else {
        message.error(result.message || '创建文件夹失败')
      }
    } catch (e) {
      message.error('创建文件夹时发生异常')
    }
  }

  const handleNewFile = async () => {
    if (!currentPath) { message.warning('请先选择一个目标目录'); return }
    if (!window.electronAPI) { message.error('系统接口不可用'); return }
    try {
      const result = await window.electronAPI.createFile(currentPath, '新建文件.txt')
      if (result.success) {
        message.success('文件 "新建文件.txt" 已创建')
        useAppStore.getState().forceRefresh()
      } else {
        message.error(result.message || '创建文件失败')
      }
    } catch (e) {
      message.error('创建文件时发生异常')
    }
  }

  const newItems = [
    { key: 'folder', icon: <FolderAddOutlined />, label: '新建文件夹', disabled: isReadOnly },
    { key: 'file', icon: <FileAddOutlined />, label: '新建文件', disabled: isReadOnly },
  ]

  const handleMenuClick = ({ key }: { key: string }) => {
    if (key === 'folder') handleNewFolder()
    if (key === 'file') handleNewFile()
  }

  const canGoBack = historyIndex > 0
  const canGoForward = historyIndex < history.length - 1
  const canGoUp = currentPath && currentPath.match(/^[a-zA-Z]:\\$/) ? false : !!currentPath

  const segOptions = [
    { label: <span><UnorderedListOutlined /> <span style={{ marginLeft: 4 }}>列表</span></span>, value: 'list' },
    { label: <span><ApartmentOutlined /> <span style={{ marginLeft: 4 }}>树状</span></span>, value: 'tree' },
    { label: <span><PieChartOutlined /> <span style={{ marginLeft: 4 }}>占比</span></span>, value: 'treemap' },
    { label: <span><TagsOutlined /> <span style={{ marginLeft: 4 }}>标签</span></span>, value: 'tags' },
  ]

  return (
    <div
      style={{
        padding: '6px 12px',
        background: 'var(--bg-secondary, #ffffff)',
        borderBottom: '1px solid var(--border-light, #e8ecf1)',
        display: 'flex',
        flexDirection: 'column',
        gap: 0,
        userSelect: 'none',
      }}
    >
      {/* 第一行：导航 + 面包屑 + 操作 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 36 }}>
        {/* 导航按钮 */}
        <Space size={2}>
          <Tooltip title="后退">
            <button className="fm-toolbar-btn" onClick={navigateBack} disabled={!canGoBack} style={{ opacity: canGoBack ? 1 : 0.3, cursor: canGoBack ? 'pointer' : 'default' }}>
              <LeftOutlined style={{ fontSize: 13 }} />
            </button>
          </Tooltip>
          <Tooltip title="前进">
            <button className="fm-toolbar-btn" onClick={navigateForward} disabled={!canGoForward} style={{ opacity: canGoForward ? 1 : 0.3, cursor: canGoForward ? 'pointer' : 'default' }}>
              <RightOutlined style={{ fontSize: 13 }} />
            </button>
          </Tooltip>
          <Tooltip title="上一层">
            <button className="fm-toolbar-btn" onClick={navigateUp} disabled={!canGoUp} style={{ opacity: canGoUp ? 1 : 0.3, cursor: canGoUp ? 'pointer' : 'default' }}>
              <VerticalAlignTopOutlined style={{ fontSize: 13 }} />
            </button>
          </Tooltip>
          <Tooltip title="刷新">
            <button className="fm-toolbar-btn" onClick={refresh}>
              <ReloadOutlined style={{ fontSize: 13 }} />
            </button>
          </Tooltip>
        </Space>

        <div style={{ width: 1, height: 20, background: 'var(--border-light, #e8ecf1)', margin: '0 4px' }} />

        {/* 面包屑 */}
        <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
          <Breadcrumb />
        </div>

        {/* 右侧操作组 */}
        <Space size={4}>
          {/* 搜索框 */}
          <Input
            className="fm-search-input"
            prefix={<SearchOutlined style={{ fontSize: 13 }} />}
            placeholder="搜索文件..."
            value={searchText}
            onChange={(e) => handleSearch(e.target.value)}
            allowClear
            style={{ width: 200, height: 32, fontSize: 13 }}
            onClear={() => handleSearch('')}
          />

          <div style={{ width: 1, height: 20, background: 'var(--border-light, #e8ecf1)', margin: '0 2px' }} />

          {/* 隐藏文件开关 */}
          <Tooltip title={showHiddenFiles ? '隐藏系统/隐藏文件' : '显示系统/隐藏文件'}>
            <div
              onClick={toggleShowHiddenFiles}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '4px 8px',
                borderRadius: 'var(--radius-sm, 6px)',
                cursor: 'pointer',
                color: showHiddenFiles ? 'var(--accent, #4f46e5)' : 'var(--text-secondary, #64748b)',
                background: showHiddenFiles ? 'var(--accent-bg, #eef0ff)' : 'transparent',
                fontSize: 12,
                transition: 'all 0.15s',
              }}
              onMouseEnter={(e) => { if (!showHiddenFiles) e.currentTarget.style.background = 'var(--bg-hover, #eef0f4)' }}
              onMouseLeave={(e) => { if (!showHiddenFiles) e.currentTarget.style.background = 'transparent' }}
            >
              <EyeOutlined style={{ fontSize: 13 }} />
              <span style={{ whiteSpace: 'nowrap' }}>隐藏文件</span>
            </div>
          </Tooltip>

          <div style={{ width: 1, height: 20, background: 'var(--border-light, #e8ecf1)', margin: '0 2px' }} />

          {/* 新建按钮 */}
          <Dropdown menu={{ items: newItems, onClick: handleMenuClick }} trigger={['click']}>
            <Tooltip title={isReadOnly ? '系统盘(C:)为只读保护模式，禁止新建操作' : '新建'}>
              <Button
                type="primary"
                size="small"
                icon={<PlusOutlined />}
                disabled={isReadOnly}
                style={{
                  borderRadius: 'var(--radius-sm, 6px)',
                  height: 30,
                  fontSize: 13,
                  background: isReadOnly ? undefined : 'var(--accent, #4f46e5)',
                }}
              >
                新建
              </Button>
            </Tooltip>
          </Dropdown>

          {/* 视图切换胶囊 */}
          <Segmented
            value={viewMode}
            onChange={(val) => setViewMode(val as any)}
            options={segOptions}
            size="small"
            style={{
              fontSize: 12,
              borderRadius: 'var(--radius-lg, 14px)',
              padding: 2,
            }}
          />
        </Space>
      </div>

      {/* 第二行：状态提示 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, height: 26, paddingLeft: 2 }}>
        {selectedFiles.size > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--accent, #4f46e5)' }}>
            <CheckCircleOutlined />
            <Text style={{ fontSize: 12, color: 'var(--accent, #4f46e5)' }}>
              已选择 {selectedFiles.size} 项
            </Text>
            <a
              onClick={clearSelection}
              style={{ fontSize: 12, color: 'var(--text-tertiary, #94a3b8)', cursor: 'pointer', textDecoration: 'none' }}
              onMouseEnter={(e) => e.currentTarget.style.color = 'var(--text-primary, #1e293b)'}
              onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-tertiary, #94a3b8)'}
            >
              取消全选
            </a>
          </div>
        )}
        {startupCalc.isCalculating && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, maxWidth: 400 }}>
            <Progress
              percent={progressPercent}
              size="small"
              strokeColor="var(--accent, #4f46e5)"
              style={{ margin: 0, flex: 1 }}
            />
            <Text style={{ fontSize: 11, color: 'var(--text-tertiary, #94a3b8)', whiteSpace: 'nowrap' }}>
              {currentStep || '扫描中...'}
            </Text>
          </div>
        )}
      </div>
    </div>
  )
}
