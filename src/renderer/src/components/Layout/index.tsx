import React, { useState } from 'react'
import { Layout as AntLayout } from 'antd'
import { FileTree } from '../FileTree/index'
import { FileList } from '../FileList/index'
import { Breadcrumb } from '../Breadcrumb/index'
import { Toolbar } from '../Toolbar/index'
import { TreemapView } from '../TreemapView/index'
import { TreeView } from '../TreeView/index'
import { TagView } from '../TagView/index'
import { MenuModals } from '../MenuModals/index'
import { useAppStore } from '../../store/index'

const { Sider, Content } = AntLayout

export function Layout() {
  const viewMode = useAppStore((state) => state.viewMode)
  const isReadOnly = useAppStore((state) => state.isReadOnly)
  const [siderCollapsed, setSiderCollapsed] = useState(false)

  const renderMainContent = () => {
    switch (viewMode) {
      case 'treemap':
        return <TreemapView />
      case 'tree':
        return <TreeView />
      case 'tags':
        return <TagView />
      case 'list':
      default:
        return <FileList />
    }
  }

  return (
    <AntLayout style={{ height: '100vh' }}>
      <Sider
        width={260}
        collapsible
        collapsed={siderCollapsed}
        onCollapse={setSiderCollapsed}
        theme="light"
        style={{
          borderRight: '1px solid #e8e8e8',
          overflow: 'auto',
        }}
      >
        <div style={{
          height: 48,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderBottom: '1px solid #e8e8e8',
          fontWeight: 600,
          fontSize: 16,
          color: '#1677ff',
          gap: 6,
        }}>
          {siderCollapsed ? 'FM' : 'FolderMatrix'}
          {isReadOnly && (
            <span style={{
              fontSize: 10,
              color: '#d46b08',
              background: '#fff7e6',
              padding: '1px 4px',
              borderRadius: 3,
              fontWeight: 400,
              lineHeight: '16px',
            }}>
              只读
            </span>
          )}
        </div>
        <FileTree />
      </Sider>
      <AntLayout>
        <Toolbar />
        <Content style={{ overflow: 'auto', padding: 0 }}>
          {renderMainContent()}
        </Content>
      </AntLayout>
      <MenuModals />
    </AntLayout>
  )
}
