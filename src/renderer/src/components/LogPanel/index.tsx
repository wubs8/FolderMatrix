import React, { useEffect, useState, useRef, useCallback } from 'react'
import { Button, Typography, Tag, Tooltip, Select, Space, Input, message, Modal } from 'antd'
import {
  ReloadOutlined,
  ClearOutlined,
  FolderOpenOutlined,
  SearchOutlined,
  BugOutlined,
  InfoCircleOutlined,
  WarningOutlined,
  CloseCircleOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons'
import type { LogEntry } from '@shared/types'

const { Text } = Typography

const LEVEL_CONFIG: Record<string, { color: string; icon: React.ReactNode; label: string }> = {
  error: { color: '#ff4d4f', icon: <CloseCircleOutlined />, label: '错误' },
  warn: { color: '#faad14', icon: <WarningOutlined />, label: '警告' },
  info: { color: '#1677ff', icon: <InfoCircleOutlined />, label: '信息' },
  debug: { color: '#8c8c8c', icon: <BugOutlined />, label: '调试' },
}

const MODULE_COLORS: Record<string, string> = {
  main: '#4f46e5',
  renderer: '#08979c',
  'ipc:logger': '#c41d7f',
  'ipc:file': '#7cb305',
  'ipc:db': '#d48806',
  'services:file': '#7cb305',
  'services:scanner': '#d4380d',
  'services:watcher': '#e84749',
  'services:database': '#d48806',
}

function getModuleColor(module: string): string {
  for (const [prefix, color] of Object.entries(MODULE_COLORS)) {
    if (module === prefix || module.startsWith(prefix)) return color
  }
  return '#5a5a7a'
}

function LogInfoModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      title="日志监控面板 — 使用指南"
      open={open}
      onCancel={onClose}
      footer={<Button type="primary" onClick={onClose}>我知道了</Button>}
      width={640}
      bodyStyle={{ maxHeight: 520, overflow: 'auto' }}
    >
      <div style={{ fontSize: 13, lineHeight: 1.8, color: '#444' }}>

        <div style={{ marginBottom: 16 }}>
          <Text strong style={{ fontSize: 14, color: '#4f46e5' }}>什么是日志监控面板？</Text>
          <div style={{ marginTop: 4 }}>
            日志监控面板是 FolderMatrix 的"黑匣子"，记录应用运行过程中所有关键操作的执行情况、
            函数调用结果、错误信息和系统状态变更。当你遇到问题时，这里是排查的第一站。
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <Text strong style={{ fontSize: 14, color: '#4f46e5' }}>日志等级说明</Text>
          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Tag color="#ff4d4f" style={{ margin: 0, fontSize: 11 }}>错误 ERROR</Tag>
              <span style={{ fontSize: 12 }}>应用可恢复的错误，必须记录堆栈。如文件读写失败 (EPERM)、数据库连接失败、IPC 参数错误</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Tag color="#faad14" style={{ margin: 0, fontSize: 11 }}>警告 WARN</Tag>
              <span style={{ fontSize: 12 }}>非错误但需要注意的情况。如文件被占用无法读取、缓存失效、用户操作无权限目录</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Tag color="#1677ff" style={{ margin: 0, fontSize: 11 }}>信息 INFO</Tag>
              <span style={{ fontSize: 12 }}>重要操作记录、正常业务流转。如扫描开始/结束、文件新建/删除、设置变更</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Tag color="#8c8c8c" style={{ margin: 0, fontSize: 11 }}>调试 DEBUG</Tag>
              <span style={{ fontSize: 12 }}>开发调试细节。如函数调用参数、中间计算结果、详细状态变更</span>
            </div>
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <Text strong style={{ fontSize: 14, color: '#4f46e5' }}>模块标签颜色映射</Text>
          <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {Object.entries(MODULE_COLORS).map(([mod, color]) => (
              <Tag key={mod} color={color} style={{ margin: 0 }}>{mod}</Tag>
            ))}
            <Tag color="#5a5a7a" style={{ margin: 0 }}>其他模块</Tag>
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <Text strong style={{ fontSize: 14, color: '#4f46e5' }}>架构关系示意</Text>
          <pre style={{
            background: '#1a1a2e', color: '#e0e0e0', padding: 16, borderRadius: 8,
            fontSize: 12, lineHeight: 1.7, marginTop: 8, overflow: 'auto',
          }}>
{`┌─────────────────────────────────────────────────┐
│                  用户操作                        │
│    (点击、快捷键、菜单选择)                      │
└──────────────────┬──────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────┐
│            渲染进程 (React 组件)                  │
│  ┌─────────┐ ┌──────────┐ ┌────────────────┐   │
│  │ Toolbar │ │ FileList │ │ 其他组件...     │   │
│  └────┬────┘ └────┬─────┘ └───────┬────────┘   │
│       │           │               │            │
│  ┌────▼───────────▼───────────────▼────────┐    │
│  │        window.electronAPI.log()         │    │
│  │        (IPC send 'renderer-log')        │    │
│  └───────────────────┬─────────────────────┘    │
└──────────────────────┼──────────────────────────┘
                       │  IPC 通信
                       ▼
┌─────────────────────────────────────────────────┐
│             主进程 (Node.js)                     │
│  ┌─────────────────────────────────────────┐   │
│  │      LoggerService (日志核心引擎)        │   │
│  │  ┌──────────┐  ┌──────────────────┐    │   │
│  │  │ 内存缓存  │  │ Winston (文件输出) │    │   │
│  │  │ (5000条)  │  │ 每日轮转 20MB    │    │   │
│  │  └──────────┘  └──────────────────┘    │   │
│  └─────────────────────────────────────────┘   │
│         ▲          ▲          ▲                │
│         │          │          │                │
│  ┌──────┴──┐ ┌────┴───┐ ┌───┴───────┐        │
│  │ main.ts │ │ 服务层  │ │ IPC handlers│       │
│  │ 生命周期 │ │ 文件操作 │ │ 数据库操作  │       │
│  └─────────┘ └────────┘ └───────────┘        │
└─────────────────────────────────────────────────┘`}</pre>
        </div>

        <div style={{ marginBottom: 16 }}>
          <Text strong style={{ fontSize: 14, color: '#4f46e5' }}>日志记录标准</Text>
          <div style={{ marginTop: 8, fontSize: 12 }}>
            <div style={{ fontWeight: 600, color: '#ff4d4f', marginBottom: 4 }}>核心级（ERROR）— 必须立即关注</div>
            <div style={{ paddingLeft: 16, marginBottom: 8, color: '#666' }}>
              数据库连接失败 · 文件系统操作失败 (EPERM/EACCES) · IPC 通信异常 · 服务初始化失败 · 未捕获的异常
            </div>
            <div style={{ fontWeight: 600, color: '#faad14', marginBottom: 4 }}>日常级（WARN）— 需要注意</div>
            <div style={{ paddingLeft: 16, marginBottom: 8, color: '#666' }}>
              缓存失效/清除 · 权限不足操作被降级 · 文件被占用 · 配置项缺失使用默认值 · 数据库查询缓慢
            </div>
            <div style={{ fontWeight: 600, color: '#1677ff', marginBottom: 4 }}>操作级（INFO）— 日常审计</div>
            <div style={{ paddingLeft: 16, marginBottom: 8, color: '#666' }}>
              应用启动/退出 · 扫描开始/完成 · 文件/文件夹创建/删除/重命名 · 剪贴板操作 · 视图切换 · 设置变更 · 标签/模板/快照操作
            </div>
            <div style={{ fontWeight: 600, color: '#8c8c8c', marginBottom: 4 }}>调试级（DEBUG）— 开发诊断</div>
            <div style={{ paddingLeft: 16, marginBottom: 8, color: '#666' }}>
              函数调用参数详情 · IPC 请求/响应明细 · 状态变更前后对比 · 定时器触发 · 文件变更事件
            </div>
          </div>
        </div>

        <div>
          <Text strong style={{ fontSize: 14, color: '#4f46e5' }}>使用技巧</Text>
          <div style={{ marginTop: 4, fontSize: 12, color: '#666', paddingLeft: 16 }}>
            <div>• <Text code>级别过滤</Text>：快速定位错误或特定级别的日志</div>
            <div>• <Text code>搜索</Text>：按关键字搜索日志消息和模块名</div>
            <div>• <Text code>自动刷新</Text>：默认 3 秒轮询最新日志，操作时可关闭避免干扰</div>
            <div>• <Text code>打开文件夹</Text>：直接打开日志文件目录，可用记事本/VS Code 查看历史文件</div>
            <div>• <Text code>模块标签颜色</Text>：每个模块用不同颜色标记，一目了然定位日志来源</div>
            <div>• <Text code>日志文件</Text>：保存在用户数据目录 <Text code>logs/</Text> 下，按天轮转，最多保留 30 天</div>
          </div>
        </div>

      </div>
    </Modal>
  )
}

export function LogPanel() {
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [filterLevel, setFilterLevel] = useState<string | undefined>(undefined)
  const [searchText, setSearchText] = useState('')
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [infoOpen, setInfoOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    const seen = localStorage.getItem('logPanelIntroSeen')
    if (!seen) {
      setInfoOpen(true)
      localStorage.setItem('logPanelIntroSeen', '1')
    }
  }, [])

  const loadLogs = useCallback(async () => {
    if (!window.electronAPI) return
    try {
      const data = await window.electronAPI.getRecentLogs(500, filterLevel)
      setLogs(data)
    } catch (e) {
      console.error('Failed to load logs:', e)
    }
  }, [filterLevel])

  useEffect(() => {
    loadLogs()
  }, [loadLogs])

  useEffect(() => {
    if (autoRefresh) {
      timerRef.current = setInterval(loadLogs, 3000)
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [autoRefresh, loadLogs])

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = 0
    }
  }, [logs])

  const handleClear = async () => {
    if (!window.electronAPI) return
    await window.electronAPI.clearLogCache()
    setLogs([])
    message.success('日志缓存已清除')
  }

  const handleOpenFolder = async () => {
    if (!window.electronAPI) return
    await window.electronAPI.openLogFolder()
  }

  const filteredLogs = searchText
    ? logs.filter((e) =>
        e.message.toLowerCase().includes(searchText.toLowerCase()) ||
        e.module.toLowerCase().includes(searchText.toLowerCase())
      )
    : logs

  const getLevelTag = (level: string) => {
    const cfg = LEVEL_CONFIG[level] || LEVEL_CONFIG.info
    return (
      <Tag color={cfg.color} style={{ margin: 0, fontSize: 11, lineHeight: '18px', padding: '0 6px' }}>
        {cfg.icon}
        <span style={{ marginLeft: 3 }}>{cfg.label}</span>
      </Tag>
    )
  }

  const formatTime = (ts: string) => {
    try {
      const d = new Date(ts)
      const pad = (n: number) => String(n).padStart(2, '0')
      return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
    } catch {
      return ts
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <LogInfoModal open={infoOpen} onClose={() => setInfoOpen(false)} />

      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
        flexShrink: 0,
      }}>
        <Space size={8}>
          <Select
            value={filterLevel || 'all'}
            onChange={(val) => setFilterLevel(val === 'all' ? undefined : val)}
            size="small"
            style={{ width: 100 }}
            options={[
              { value: 'all', label: '全部级别' },
              { value: 'error', label: '仅错误' },
              { value: 'warn', label: '仅警告' },
              { value: 'info', label: '仅信息' },
              { value: 'debug', label: '仅调试' },
            ]}
          />
          <Input
            prefix={<SearchOutlined style={{ fontSize: 12, color: '#999' }} />}
            placeholder="搜索日志..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            size="small"
            style={{ width: 180 }}
            allowClear
          />
        </Space>
        <Space size={6}>
          <Tooltip title="查看使用指南">
            <Button size="small" icon={<QuestionCircleOutlined />} onClick={() => setInfoOpen(true)}>
              指南
            </Button>
          </Tooltip>
          <Tooltip title={autoRefresh ? '关闭自动刷新' : '开启自动刷新'}>
            <Button
              size="small"
              icon={<ReloadOutlined />}
              type={autoRefresh ? 'primary' : 'default'}
              onClick={() => setAutoRefresh(!autoRefresh)}
            >
              自动
            </Button>
          </Tooltip>
          <Button size="small" icon={<ReloadOutlined />} onClick={loadLogs}>
            刷新
          </Button>
          <Button size="small" icon={<ClearOutlined />} onClick={handleClear}>
            清除
          </Button>
          <Button size="small" icon={<FolderOpenOutlined />} onClick={handleOpenFolder}>
            打开文件夹
          </Button>
        </Space>
      </div>

      <div
        ref={containerRef}
        style={{
          flex: 1,
          overflow: 'auto',
          background: '#1a1a2e',
          borderRadius: 6,
          padding: '8px 0',
          fontFamily: "'Cascadia Code', 'Fira Code', 'Consolas', monospace",
          fontSize: 12,
          lineHeight: 1.7,
        }}
      >
        {filteredLogs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#555' }}>
            <Text style={{ color: '#555', fontSize: 13 }}>暂无日志记录</Text>
          </div>
        ) : (
          filteredLogs.map((entry) => {
            const isError = entry.level === 'error'
            const isWarn = entry.level === 'warn'
            const isDebug = entry.level === 'debug'
            const textColor = isError ? '#ff6b6b' : isWarn ? '#ffd93d' : isDebug ? '#888' : '#c8c8dc'
            const modColor = getModuleColor(entry.module)
            return (
              <div
                key={entry.id}
                style={{
                  padding: '2px 16px',
                  background: isError ? 'rgba(255,107,107,0.06)' : isWarn ? 'rgba(255,217,61,0.04)' : 'transparent',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                }}
              >
                <Text style={{ color: '#5a5a7a', fontSize: 11, flexShrink: 0, width: 70, fontFamily: 'inherit' }}>
                  {formatTime(entry.timestamp)}
                </Text>
                {getLevelTag(entry.level)}
                <span style={{
                  color: modColor,
                  fontSize: 11,
                  flexShrink: 0,
                  fontWeight: 600,
                  background: modColor + '18',
                  padding: '0 6px',
                  borderRadius: 3,
                  lineHeight: '20px',
                }}>
                  [{entry.module}]
                </span>
                <Text style={{ color: textColor, fontSize: 12, wordBreak: 'break-all', fontFamily: 'inherit' }}>
                  {entry.message}
                  {entry.meta && (
                    <Text style={{ color: '#5a5a7a', fontSize: 11, marginLeft: 8, fontFamily: 'inherit' }}>
                      {entry.meta}
                    </Text>
                  )}
                </Text>
              </div>
            )
          })
        )}
      </div>

      <div style={{ marginTop: 8, textAlign: 'right', flexShrink: 0 }}>
        <Text style={{ color: '#666', fontSize: 11 }}>
          显示 {filteredLogs.length} 条日志
          {!autoRefresh && ' (自动刷新已关闭)'}
        </Text>
      </div>
    </div>
  )
}
