import React, { useEffect, useState, useRef, useCallback } from 'react'
import { Spin, Empty, Button, Space, Typography, Tooltip, message, Tag, Progress } from 'antd'
import { ReloadOutlined, ZoomInOutlined, ZoomOutOutlined, AimOutlined, ClearOutlined, SwapOutlined, FullscreenOutlined } from '@ant-design/icons'
import { useAppStore } from '../../store/index'

interface RadialMindMapProps {
  rootPath: string
  maxDepth?: number
  showFiles?: boolean
}

function findNodeInTree(tree: any, targetPath: string): any | null {
  if (!tree) return null
  if (tree.path === targetPath) return tree
  if (tree.children) {
    for (const child of tree.children) {
      const found = findNodeInTree(child, targetPath)
      if (found) return found
    }
  }
  return null
}

function updateNodeChildren(tree: any, nodePath: string, children: any[]): boolean {
  const node = findNodeInTree(tree, nodePath)
  if (node && node.isDirectory) {
    node.children = children
    return true
  }
  return false
}

function collectDirNodesAtDepth(tree: any, targetDepth: number): any[] {
  const result: any[] = []
  function walk(node: any, depth: number) {
    if (!node) return
    if (depth === targetDepth && node.isDirectory) {
      result.push(node)
      return
    }
    if (depth < targetDepth && node.children) {
      for (const child of node.children) {
        walk(child, depth + 1)
      }
    }
  }
  walk(tree, 0)
  return result
}

const MAX_CHARS = 14

const radialCache = new Map<string, {
  treeData: any
  loadedDepth: number
  applyDepth: boolean
}>()

function Legend() {
  const [hovered, setHovered] = useState(false)
  return (
    <div
      style={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        background: hovered ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.6)',
        padding: '10px 14px',
        borderRadius: 12,
        zIndex: 1000,
        boxShadow: hovered ? '0 4px 20px rgba(0,0,0,0.12)' : '0 2px 8px rgba(0,0,0,0.06)',
        pointerEvents: 'auto',
        fontSize: 12,
        lineHeight: '22px',
        userSelect: 'none',
        border: '1px solid rgba(255,255,255,0.8)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        transition: 'all 0.25s ease',
        cursor: 'default',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div style={{ fontWeight: 600, marginBottom: 4, color: 'var(--text-primary, #1e293b)', fontSize: 12 }}>
        图例
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ display: 'inline-block', width: 20, height: 3, background: 'var(--border-hover, #d0d5dd)', borderRadius: 1 }} />
        <span style={{ color: 'var(--text-secondary, #64748b)' }}>连接线</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: 'var(--accent, #4f46e5)', border: '2px solid #fff', boxShadow: '0 0 4px rgba(79,70,229,0.3)' }} />
        <span style={{ color: 'var(--text-secondary, #64748b)' }}>文件夹</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: '#10b981', border: '2px solid #fff', boxShadow: '0 0 4px rgba(16,185,129,0.3)' }} />
        <span style={{ color: 'var(--text-secondary, #64748b)' }}>文件</span>
      </div>
    </div>
  )
}

export function RadialMindMap({ rootPath, maxDepth = 2, showFiles = false }: RadialMindMapProps) {
  const { showHiddenFiles, setCurrentPath } = useAppStore()
  const [TreeComponent, setTreeComponent] = useState<any>(null)
  const [treeData, setTreeData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [loadingPaths, setLoadingPaths] = useState<Set<string>>(new Set())
  const [error, setError] = useState('')
  const [translate, setTranslate] = useState({ x: 300, y: 250 })
  const [zoom, setZoom] = useState(0.8)
  const [orientation, setOrientation] = useState<'radial' | 'horizontal'>('radial')
  const [applyDepth, setApplyDepth] = useState(true)
  const [progress, setProgress] = useState(0)
  const [loadingMessage, setLoadingMessage] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const loadIdRef = useRef(0)
  const expandIdRef = useRef(0)
  const treeDataRef = useRef<any>(null)
  const loadedDepthRef = useRef(0)
  const hasRestoredFromCache = useRef(false)

  useEffect(() => {
    import('react-d3-tree').then((mod) => {
      setTreeComponent(() => mod.default)
    })
  }, [])

  useEffect(() => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const tx = orientation === 'horizontal' ? 200 : rect.width / 2
    setTranslate({ x: tx, y: rect.height / 2 })
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect
        if (width > 0 && height > 0) {
          setTranslate({ x: orientation === 'horizontal' ? 200 : width / 2, y: height / 2 })
        }
      }
    })
    observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [orientation])

  const loadTree = useCallback(async (forceRefresh: boolean = false) => {
    if (!rootPath || !window.electronAPI) return

    if (!forceRefresh) {
      const cached = radialCache.get(rootPath)
      if (cached) {
        treeDataRef.current = cached.treeData
        loadedDepthRef.current = cached.loadedDepth
        setTreeData(cached.treeData)
        setApplyDepth(cached.applyDepth)
        setLoading(false)
        setProgress(100)
        setLoadingMessage('')
        setError('')
        hasRestoredFromCache.current = true
        return
      }
    }

    const id = ++loadIdRef.current
    ++expandIdRef.current
    setLoading(true)
    setError('')
    setProgress(0)
    setTreeData(null)
    setLoadingMessage('正在扫描第 1 层...')

    try {
      const data = await window.electronAPI.buildDeepTree(rootPath, 1, showHiddenFiles, showFiles)
      if (id !== loadIdRef.current) return
      treeDataRef.current = data
      loadedDepthRef.current = 1
      setProgress(15)
      setLoadingMessage(`第 1 层完成 (${data.children?.length || 0} 项)`)
      const expandId = ++expandIdRef.current
      for (let d = 1; d < maxDepth; d++) {
        if (expandIdRef.current !== expandId) return
        const dirsAtDepth = collectDirNodesAtDepth(data, d)
        if (dirsAtDepth.length === 0) continue
        const totalAtDepth = dirsAtDepth.length
        setLoadingMessage(`正在展开第 ${d + 1} 层 (${totalAtDepth} 个文件夹)...`)
        let doneCount = 0
        for (const dirNode of dirsAtDepth) {
          if (expandIdRef.current !== expandId) return
          if (dirNode.children && dirNode.children.length > 0) continue
          try {
            const childData = await window.electronAPI.buildDeepTree(dirNode.path, 1, showHiddenFiles, showFiles)
            if (expandIdRef.current !== expandId) return
            const filtered = childData ? childData.children.filter((c: any) => showFiles || c.isDirectory !== false) : []
            updateNodeChildren(data, dirNode.path, filtered)
          } catch {
            continue
          }
          doneCount++
          const layerProgress = Math.round((doneCount / totalAtDepth) * 100)
          setProgress(15 + Math.round(80 * (d + layerProgress / 100) / Math.max(maxDepth, 1)))
        }
        loadedDepthRef.current = d + 1
        setLoadingMessage(`第 ${d + 1} 层完成 (${doneCount} 个文件夹)`)
        setProgress(15 + Math.round(80 * (d + 1) / Math.max(maxDepth, 1)))
      }
      treeDataRef.current = { ...data }
      setTreeData(treeDataRef.current)
      radialCache.set(rootPath, { treeData: treeDataRef.current, loadedDepth: loadedDepthRef.current, applyDepth: true })
      setProgress(100)
      setLoadingMessage('')
      setLoading(false)
    } catch (err: any) {
      if (id !== loadIdRef.current) return
      setError(err?.message || '加载失败')
      setLoading(false)
    }
  }, [rootPath, maxDepth, showHiddenFiles, showFiles])

  const prevShowFilesRef = useRef(showFiles)

  useEffect(() => {
    if (!TreeComponent) return
    const showFilesChanged = prevShowFilesRef.current !== showFiles
    prevShowFilesRef.current = showFiles
    if (!rootPath) return
    if (showFilesChanged) {
      loadTree(true)
    } else {
      loadTree()
    }
  }, [TreeComponent, rootPath, showFiles])

  const expandToDepth = useCallback(async (fromDepth: number, toDepth: number) => {
    const currentData = treeDataRef.current
    if (!currentData || toDepth <= fromDepth) return
    const id = ++expandIdRef.current
    setLoading(true)
    setError('')
    for (let d = fromDepth; d < toDepth; d++) {
      if (expandIdRef.current !== id) return
      const dirsAtDepth = collectDirNodesAtDepth(currentData, d)
      if (dirsAtDepth.length === 0) continue
      setLoadingMessage(`正在展开第 ${d + 1} 层 (${dirsAtDepth.length} 个文件夹)...`)
      setProgress(15 + Math.round(80 * (d + 1) / Math.max(toDepth, 1)))
      for (const dirNode of dirsAtDepth) {
        if (expandIdRef.current !== id) return
        if (dirNode.children && dirNode.children.length > 0) continue
        try {
          const childData = await window.electronAPI.buildDeepTree(dirNode.path, 1, showHiddenFiles, showFiles)
          if (expandIdRef.current !== id) return
          const filtered = childData ? childData.children.filter((c: any) => showFiles || c.isDirectory !== false) : []
          updateNodeChildren(currentData, dirNode.path, filtered)
        } catch {
          continue
        }
      }
      loadedDepthRef.current = d + 1
    }
    treeDataRef.current = { ...currentData }
    setTreeData(treeDataRef.current)
    radialCache.set(rootPath, { treeData: treeDataRef.current, loadedDepth: loadedDepthRef.current, applyDepth })
    setProgress(100)
    setLoadingMessage('')
    setLoading(false)
  }, [showHiddenFiles, showFiles])

  useEffect(() => {
    if (treeDataRef.current && loadedDepthRef.current > 0 && maxDepth > loadedDepthRef.current) {
      expandToDepth(loadedDepthRef.current, maxDepth)
    }
  }, [maxDepth, expandToDepth])

  const handleNodeClick = async (clickedNode: any) => {
    const nodeData = clickedNode?.data || clickedNode
    const nodePath = nodeData?.path
    if (!nodePath || !window.electronAPI) return
    setCurrentPath(nodePath)
    if (nodeData.isDirectory === false) return
    if (loadingPaths.has(nodePath)) return
    const currentData = treeDataRef.current
    if (!currentData) return
    const existingNode = findNodeInTree(currentData, nodePath)
    if (!existingNode) return
    if (existingNode.children && existingNode.children.length > 0) return
    setApplyDepth(false)
    setLoadingPaths((prev) => new Set(prev).add(nodePath))
    try {
      const data = await window.electronAPI.buildDeepTree(nodePath, 1, showHiddenFiles, showFiles)
      const filteredChildren = data ? (data.children || []).filter((child: any) => showFiles || child.isDirectory !== false) : []
      const treeRef = treeDataRef.current
      const updated = updateNodeChildren(treeRef, nodePath, filteredChildren)
      if (updated) {
        treeDataRef.current = { ...treeRef }
        setTreeData(treeDataRef.current)
        radialCache.set(rootPath, { treeData: treeDataRef.current, loadedDepth: loadedDepthRef.current, applyDepth: false })
      }
    } catch {
      message.warning('无法加载子目录', 1)
    } finally {
      setLoadingPaths((prev) => {
        const next = new Set(prev)
        next.delete(nodePath)
        return next
      })
    }
  }

  const handleResetToDepth = () => {
    setApplyDepth(true)
    loadTree(true)
  }

  const renderCustomNodeElement = useCallback(({ nodeDatum }: any) => {
    const name = nodeDatum.name || ''
    const displayName = name.length > MAX_CHARS ? name.substring(0, MAX_CHARS) + '…' : name
    const isDir = nodeDatum.isDirectory !== false
    const nodePath = nodeDatum.path || ''
    const isLoading = loadingPaths.has(nodePath)
    const hasChildren = isDir && nodeDatum.children && nodeDatum.children.length > 0

    return (
      <g>
        {isLoading ? (
          <g>
            <circle r={12} fill="none" stroke="var(--accent, #4f46e5)" strokeWidth={2.5} opacity={0.6}>
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="0 0 0"
                to="360 0 0"
                dur="1s"
                repeatCount="indefinite"
              />
            </circle>
            <circle r={4} fill="var(--accent, #4f46e5)" opacity={0.8} />
          </g>
        ) : (
          <g>
            {/* 发光圈 */}
            {isDir && (
              <circle
                r={14}
                fill="none"
                stroke="var(--accent, #4f46e5)"
                strokeWidth={0.5}
                opacity={0.15}
              />
            )}
            <circle
              r={isDir ? 10 : 6}
              fill={isDir ? 'var(--accent, #4f46e5)' : '#10b981'}
              stroke="#fff"
              strokeWidth={2.5}
              style={{ cursor: 'pointer', filter: isDir ? 'drop-shadow(0 0 3px rgba(79,70,229,0.3))' : 'drop-shadow(0 0 2px rgba(16,185,129,0.2))' }}
            />
          </g>
        )}
        {hasChildren && (
          <circle
            r={3}
            cx={isDir ? 16 : 12}
            fill="#fff"
            opacity={0.8}
          />
        )}
        <text
          x={isDir ? 18 : 14}
          y={5}
          fill="var(--text-primary, #1e293b)"
          style={{ fontSize: 14, fontWeight: isDir ? 500 : 'normal', textShadow: '0 1px 3px rgba(255,255,255,0.9)', cursor: 'default' }}
        >
          {displayName}
        </text>
        <title>{name}</title>
      </g>
    )
  }, [loadingPaths])

  const handleResetView = () => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    setTranslate({ x: orientation === 'horizontal' ? 200 : rect.width / 2, y: rect.height / 2 })
    setZoom(0.8)
  }

  const handleZoomIn = () => { setZoom((prev) => Math.min(prev + 0.3, 5)) }
  const handleZoomOut = () => { setZoom((prev) => Math.max(prev - 0.3, 0.1)) }

  const toggleOrientation = () => {
    setOrientation((prev) => (prev === 'radial' ? 'horizontal' : 'radial'))
  }

  const handleFullscreen = () => {
    if (!containerRef.current) return
    if (document.fullscreenElement) {
      document.exitFullscreen()
    } else {
      containerRef.current.requestFullscreen()
    }
  }

  if (!TreeComponent) {
    return (
      <div className="fm-radial-container" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" tip="正在加载可视化组件..." />
      </div>
    )
  }

  if (error) {
    return <Empty description={`加载失败: ${error}`} style={{ marginTop: 80 }} />
  }

  const showLoadingScreen = loading || (!treeData && !!rootPath)

  if (showLoadingScreen) {
    return (
      <div className="fm-radial-container" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin size="large" />
          <div style={{ width: 300, marginTop: 24 }}>
            <Progress percent={progress} strokeColor="var(--accent, #4f46e5)" showInfo={false} />
            <div style={{ marginTop: 8, color: 'var(--text-secondary, #64748b)', fontSize: 13 }}>{loadingMessage || '正在构建树状结构...'}</div>
          </div>
          <Typography.Text type="secondary" style={{ fontSize: 11, marginTop: 16, display: 'block' }}>
            根目录: {rootPath} · {maxDepth}层
          </Typography.Text>
        </div>
      </div>
    )
  }

  if (!treeData) {
    return <Empty description="请选择根目录" style={{ marginTop: 80 }} />
  }

  return (
    <div className="fm-radial-container">
      <div ref={containerRef} style={{ flex: 1, overflow: 'hidden' }}>
        <TreeComponent
          data={treeData}
          orientation={orientation}
          translate={translate}
          zoomable
          zoom={zoom}
          panEnabled
          scaleExtent={{ min: 0.05, max: 5 }}
          nodeSize={{ x: 500, y: 180 }}
          separation={{ siblings: 1.5, nonSiblings: 3 }}
          pathFunc="step"
          collapsible
          enableLegacyTransitions
          transitionDuration={350}
          renderCustomNodeElement={renderCustomNodeElement}
          rootNodeClassName="node-root"
          branchNodeClassName="node-branch"
          leafNodeClassName="node-leaf"
          onNodeClick={handleNodeClick}
          styles={{
            links: {
              stroke: 'var(--border-hover, #d0d5dd)',
              strokeWidth: 1.5,
              strokeDasharray: '3,3',
              opacity: 0.7,
            },
          }}
        />
      </div>

      {/* 浮动工具栏 */}
      <div
        className="fm-glass-toolbar"
        style={{
          position: 'fixed',
          bottom: 24,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1001,
        }}
      >
        <Tooltip title="切换方向">
          <Button type="text" size="small" icon={<SwapOutlined />} onClick={toggleOrientation} style={{ color: 'var(--text-secondary, #64748b)' }} />
        </Tooltip>
        <div style={{ width: 1, height: 16, background: 'var(--border-light, #e8ecf1)' }} />
        <Tooltip title="放大">
          <Button type="text" size="small" icon={<ZoomInOutlined />} onClick={handleZoomIn} style={{ color: 'var(--text-secondary, #64748b)' }} />
        </Tooltip>
        <Tooltip title="缩小">
          <Button type="text" size="small" icon={<ZoomOutOutlined />} onClick={handleZoomOut} style={{ color: 'var(--text-secondary, #64748b)' }} />
        </Tooltip>
        <Tooltip title="重置视图">
          <Button type="text" size="small" icon={<AimOutlined />} onClick={handleResetView} style={{ color: 'var(--text-secondary, #64748b)' }} />
        </Tooltip>
        <div style={{ width: 1, height: 16, background: 'var(--border-light, #e8ecf1)' }} />
        <Tooltip title="恢复到参数加载">
          <Button type="text" size="small" icon={<ClearOutlined />} onClick={handleResetToDepth} style={{ color: '#f59e0b' }} />
        </Tooltip>
        <Tooltip title="刷新重载">
          <Button type="text" size="small" icon={<ReloadOutlined />} onClick={() => loadTree(true)} style={{ color: 'var(--text-secondary, #64748b)' }} />
        </Tooltip>
        <div style={{ width: 1, height: 16, background: 'var(--border-light, #e8ecf1)' }} />
        <Tooltip title="全屏">
          <Button type="text" size="small" icon={<FullscreenOutlined />} onClick={handleFullscreen} style={{ color: 'var(--text-secondary, #64748b)' }} />
        </Tooltip>
      </div>

      <Legend />
    </div>
  )
}
