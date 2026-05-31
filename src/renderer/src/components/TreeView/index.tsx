import React, { useEffect, useState, useRef } from 'react'
import { Tree, Select, Spin, Empty, Button, Space, Typography, Switch, Tabs, Slider, InputNumber } from 'antd'
import {
  FolderOutlined,
  ReloadOutlined,
  FileOutlined,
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
  ApartmentOutlined,
} from '@ant-design/icons'
import { useAppStore } from '../../store/index'
import { FileItem, DirectoryNode } from '@shared/types'
import { RadialMindMap } from '../RadialMindMap/index'

const fileIconMap: Record<string, React.ReactNode> = {
  '.jpg': <FileImageOutlined style={{ color: '#fa8c16' }} />,
  '.jpeg': <FileImageOutlined style={{ color: '#fa8c16' }} />,
  '.png': <FileImageOutlined style={{ color: '#fa8c16' }} />,
  '.gif': <FileImageOutlined style={{ color: '#fa8c16' }} />,
  '.bmp': <FileImageOutlined style={{ color: '#fa8c16' }} />,
  '.webp': <FileImageOutlined style={{ color: '#fa8c16' }} />,
  '.svg': <FileImageOutlined style={{ color: '#fa8c16' }} />,
  '.ico': <FileImageOutlined style={{ color: '#fa8c16' }} />,
  '.mp4': <PlayCircleOutlined style={{ color: '#eb2f96' }} />,
  '.avi': <PlayCircleOutlined style={{ color: '#eb2f96' }} />,
  '.mkv': <PlayCircleOutlined style={{ color: '#eb2f96' }} />,
  '.mov': <PlayCircleOutlined style={{ color: '#eb2f96' }} />,
  '.mp3': <AudioOutlined style={{ color: '#722ed1' }} />,
  '.wav': <AudioOutlined style={{ color: '#722ed1' }} />,
  '.pdf': <FilePdfOutlined style={{ color: '#f5222d' }} />,
  '.doc': <FileWordOutlined style={{ color: '#2b579a' }} />,
  '.docx': <FileWordOutlined style={{ color: '#2b579a' }} />,
  '.xls': <FileExcelOutlined style={{ color: '#217346' }} />,
  '.xlsx': <FileExcelOutlined style={{ color: '#217346' }} />,
  '.ppt': <FilePptOutlined style={{ color: '#d24726' }} />,
  '.pptx': <FilePptOutlined style={{ color: '#d24726' }} />,
  '.txt': <FileTextOutlined style={{ color: '#595959' }} />,
  '.md': <FileTextOutlined style={{ color: '#595959' }} />,
  '.zip': <FileZipOutlined style={{ color: '#faad14' }} />,
  '.rar': <FileZipOutlined style={{ color: '#faad14' }} />,
  '.7z': <FileZipOutlined style={{ color: '#faad14' }} />,
  '.js': <CodeOutlined style={{ color: '#f7df1e' }} />,
  '.ts': <CodeOutlined style={{ color: '#3178c6' }} />,
  '.tsx': <CodeOutlined style={{ color: '#3178c6' }} />,
  '.jsx': <CodeOutlined style={{ color: '#61dafb' }} />,
  '.py': <CodeOutlined style={{ color: '#3776ab' }} />,
  '.java': <CodeOutlined style={{ color: '#ed8b00' }} />,
  '.cpp': <CodeOutlined style={{ color: '#00599c' }} />,
  '.c': <CodeOutlined style={{ color: '#00599c' }} />,
  '.html': <CodeOutlined style={{ color: '#e44d26' }} />,
  '.css': <CodeOutlined style={{ color: '#1572b6' }} />,
  '.json': <CodeOutlined style={{ color: '#292929' }} />,
  '.xml': <CodeOutlined style={{ color: '#005fad' }} />,
}

function getFileIcon(ext: string): React.ReactNode {
  return fileIconMap[ext] || <FileOutlined style={{ color: '#8c8c8c' }} />
}

function buildAntTreeData(
  nodes: DirectoryNode[],
  showFiles: boolean,
  depth: number,
  maxDepth: number,
): any[] {
  return nodes
    .filter((node) => showFiles || node.isDirectory)
    .map((node) => {
      const ext = !node.isDirectory && node.name.includes('.')
        ? node.name.substring(node.name.lastIndexOf('.'))
        : ''
      const children =
        node.isDirectory && depth < maxDepth && node.children
          ? buildAntTreeData(node.children, showFiles, depth + 1, maxDepth)
          : undefined
      return {
        title: node.name,
        key: node.path,
        isLeaf: !node.isDirectory,
        icon: node.isDirectory ? (
          <FolderOutlined style={{ color: '#faad14' }} />
        ) : (
          getFileIcon(ext)
        ),
        path: node.path,
        isDirectory: node.isDirectory,
        children,
      }
    })
}

function extractDrive(path: string): string {
  if (!path) return ''
  if (path.length >= 2 && path[1] === ':') {
    return path[0] + ':\\'
  }
  return path
}

export function TreeView() {
  const {
    setCurrentPath,
    currentPath,
    showHiddenFiles,
    treeViewDisk,
    treeViewRootDir,
    treeViewShowFiles,
    treeViewTab,
    setTreeViewDisk,
    setTreeViewRootDir,
    setTreeViewShowFiles,
    setTreeViewTab,
  } = useAppStore()

  const [rootDirs, setRootDirs] = useState<{ label: string; value: string }[]>([])
  const [treeData, setTreeData] = useState<any[]>([])
  const [loadingRoots, setLoadingRoots] = useState(false)
  const [loadingTree, setLoadingTree] = useState(false)
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([])
  const [radialDepth, setRadialDepth] = useState(2)
  const [radialDepthDraft, setRadialDepthDraft] = useState(2)
  const loadIdRef = useRef(0)

  useEffect(() => {
    if (!currentPath) return
    const detected = extractDrive(currentPath)
    if (detected && detected !== treeViewDisk) {
      setTreeViewDisk(detected)
    }
  }, [currentPath])

  useEffect(() => {
    if (treeViewDisk) {
      loadRootDirs(treeViewDisk)
    }
  }, [treeViewDisk])

  useEffect(() => {
    if (treeViewRootDir) {
      loadTreeData(treeViewRootDir)
    }
  }, [treeViewRootDir, treeViewShowFiles])

  const loadRootDirs = async (diskPath: string) => {
    if (!window.electronAPI) return
    setLoadingRoots(true)
    try {
      const items: FileItem[] = await window.electronAPI.readDirectory(diskPath, showHiddenFiles)
      setRootDirs(
        items
          .filter((item) => item.isDirectory)
          .map((item) => ({
            label: item.name,
            value: item.path,
          })),
      )
    } catch (e) {
      console.error('[TreeView] load root dirs error:', e)
      setRootDirs([])
    } finally {
      setLoadingRoots(false)
    }
  }

  const loadTreeData = async (dirPath: string) => {
    if (!window.electronAPI) return
    const thisLoadId = ++loadIdRef.current
    setLoadingTree(true)
    try {
      const tree: DirectoryNode = await window.electronAPI.getDirectoryTreeShallow(dirPath, showHiddenFiles)
      if (thisLoadId !== loadIdRef.current) return
      const children = buildAntTreeData(tree.children || [], treeViewShowFiles, 0, 3)
      setTreeData(children)
      if (children.length > 0) {
        setExpandedKeys([children[0].key])
      }
    } catch (e) {
      console.error('[TreeView] load tree error:', e)
    } finally {
      if (thisLoadId === loadIdRef.current) {
        setLoadingTree(false)
      }
    }
  }

  const handleRootDirChange = (dirPath: string) => {
    setTreeViewRootDir(dirPath)
    if (!dirPath) {
      setTreeData([])
    }
  }

  const onLoadData = async (node: any): Promise<void> => {
    if (node.children && node.children.length > 0) return
    if (!window.electronAPI || !node.isDirectory) return
    try {
      const tree: DirectoryNode = await window.electronAPI.getDirectoryTreeShallow(node.path, showHiddenFiles)
      const childNodes = buildAntTreeData(tree.children || [], treeViewShowFiles, 0, 3)
      node.children = childNodes
      setTreeData((prev) => [...prev])
    } catch {
      node.children = []
    }
  }

  const onSelect = (keys: React.Key[], info: any) => {
    if (info.node?.path) {
      setCurrentPath(info.node.path)
    }
  }

  const handleRefresh = () => {
    if (treeViewRootDir) {
      loadTreeData(treeViewRootDir)
    } else if (treeViewDisk) {
      loadRootDirs(treeViewDisk)
    }
  }

  return (
    <div style={{ padding: 16, height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ marginBottom: 12 }}>
        <Typography.Title level={5} style={{ margin: 0, marginBottom: 10 }}>
          树状展示
        </Typography.Title>
        <Space style={{ width: '100%' }} align="start" wrap>
          <Select
            placeholder="选择根目录"
            value={treeViewRootDir || undefined}
            onChange={handleRootDirChange}
            loading={loadingRoots}
            style={{ width: 300 }}
            options={rootDirs}
            allowClear
            disabled={!treeViewDisk}
            onClear={() => {
              setTreeViewRootDir('')
              setTreeData([])
            }}
            showSearch
            filterOption={(input, option) =>
              ((option?.label as string) || '').toLowerCase().includes(input.toLowerCase())
            }
          />
          <Button
            icon={<ReloadOutlined />}
            onClick={handleRefresh}
            disabled={!treeViewDisk}
            size="middle"
          />
          <Space size={4}>
            <EyeOutlined style={{ fontSize: 12, color: '#888' }} />
            <Switch
              size="small"
              checked={treeViewShowFiles}
              onChange={setTreeViewShowFiles}
            />
            <span style={{ fontSize: 11, color: '#888' }}>显示文件</span>
          </Space>
        </Space>
      </div>

      {treeViewRootDir && (
        <Tabs
          activeKey={treeViewTab}
          onChange={(key) => setTreeViewTab(key as 'list' | 'radial')}
          size="small"
          style={{ marginBottom: 8 }}
          tabBarExtraContent={
            treeViewTab === 'radial' ? (
              <Space size={8} style={{ marginRight: 8 }}>
                <ApartmentOutlined style={{ fontSize: 12, color: '#888' }} />
                <span style={{ fontSize: 11, color: '#888', whiteSpace: 'nowrap' }}>深度:</span>
                <Slider
                  min={1}
                  max={6}
                  value={radialDepthDraft}
                  onChange={setRadialDepthDraft}
                  onAfterChange={(val) => setRadialDepth(val)}
                  style={{ width: 80, margin: 0 }}
                />
                <InputNumber
                  min={1}
                  max={6}
                  value={radialDepthDraft}
                  onChange={(val) => val && setRadialDepthDraft(val)}
                  onBlur={() => setRadialDepth(radialDepthDraft)}
                  onPressEnter={() => setRadialDepth(radialDepthDraft)}
                  size="small"
                  style={{ width: 50 }}
                />
              </Space>
            ) : undefined
          }
          items={[
            { key: 'list', label: '树状列表' },
            { key: 'radial', label: '放射状图' },
          ]}
        />
      )}

      <div style={{ flex: 1, overflow: 'auto', border: '1px solid #f0f0f0', borderRadius: 6, padding: 8 }}>
        {!treeViewDisk && (
          <Empty description="请在左侧目录树中选择一个磁盘" style={{ marginTop: 80 }} />
        )}
        {treeViewDisk && !treeViewRootDir && (
          <Empty description="请选择一个根目录以显示树状结构" style={{ marginTop: 80 }} />
        )}
        {treeViewRootDir && treeViewTab === 'list' && loadingTree && (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" tip="正在加载树状结构..." />
          </div>
        )}
        {treeViewRootDir && treeViewTab === 'list' && !loadingTree && treeData.length === 0 && (
          <Empty
            description={treeViewShowFiles ? '该目录为空' : '该目录下没有子文件夹'}
            style={{ marginTop: 80 }}
          />
        )}
        {treeViewRootDir && treeViewTab === 'list' && !loadingTree && treeData.length > 0 && (
          <Tree
            treeData={treeData}
            loadData={onLoadData as any}
            onSelect={onSelect}
            expandedKeys={expandedKeys}
            onExpand={(keys) => setExpandedKeys(keys)}
            showIcon
            defaultExpandParent={false}
            style={{ fontSize: 13 }}
            blockNode
          />
        )}
        {treeViewRootDir && treeViewTab === 'radial' && (
          <RadialMindMap rootPath={treeViewRootDir} maxDepth={radialDepth} showFiles={treeViewShowFiles} />
        )}
      </div>
    </div>
  )
}