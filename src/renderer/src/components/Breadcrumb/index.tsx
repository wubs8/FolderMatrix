import React, { useState } from 'react'
import { Breadcrumb as AntBreadcrumb, Input } from 'antd'
import { HomeOutlined } from '@ant-design/icons'
import { useAppStore } from '../../store/index'

export function Breadcrumb() {
  const currentPath = useAppStore((state) => state.currentPath)
  const setCurrentPath = useAppStore((state) => state.setCurrentPath)
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState('')

  const segments = currentPath.replace(/\\/g, '/').split('/').filter(Boolean)

  const items = [
    {
      title: (
        <span onClick={() => setCurrentPath('')} style={{ cursor: 'pointer' }}>
          <HomeOutlined style={{ marginRight: 4 }} />
          此电脑
        </span>
      ),
      key: 'root',
    },
    ...segments.map((_, index) => {
      const sliced = segments.slice(0, index + 1)
      const full = sliced.join('\\')
      const normalizedPath = sliced.length === 1 && sliced[0].endsWith(':')
        ? sliced[0] + '\\'
        : full

      return {
        title: (
          <span onClick={() => setCurrentPath(normalizedPath)} style={{ cursor: 'pointer' }}>
            {segments[index]}
          </span>
        ),
        key: normalizedPath,
      }
    }),
  ]

  const handleDoubleClick = () => {
    setEditValue(currentPath)
    setIsEditing(true)
  }

  const handlePathSubmit = () => {
    if (editValue) {
      setCurrentPath(editValue)
    }
    setIsEditing(false)
  }

  if (isEditing) {
    return (
      <div style={{ padding: '4px 12px' }}>
        <Input
          autoFocus
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onPressEnter={handlePathSubmit}
          onBlur={handlePathSubmit}
          size="small"
          style={{ width: '100%' }}
        />
      </div>
    )
  }

  return (
    <div
      onDoubleClick={handleDoubleClick}
      style={{ padding: '4px 12px', cursor: 'text' }}
    >
      <AntBreadcrumb items={items} />
    </div>
  )
}
