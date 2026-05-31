import React, { useEffect, useState } from 'react'
import { List, Tag, Typography, Spin, Empty, message } from 'antd'
import {
  FolderOutlined,
  FileOutlined,
  RightOutlined,
} from '@ant-design/icons'
import { useAppStore } from '../../store/index'
import { formatFileSize, formatDate } from '../../utils/index'
import { TagCategory, FileItem, Tag as TagType } from '@shared/types'

const { Text } = Typography

export function TagView() {
  const { tags, setTags } = useAppStore()
  const [categories, setCategories] = useState<TagCategory[]>([])
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [taggedFiles, setTaggedFiles] = useState<{ file: FileItem; tag: TagType }[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const loadData = async () => {
      if (!window.electronAPI) return

      try {
        const [loadedTags, loadedCategories] = await Promise.all([
          window.electronAPI.getTags(),
          window.electronAPI.getTagCategories(),
        ])
        setTags(loadedTags)
        setCategories(loadedCategories)
      } catch (error) {
        console.error('[TagView] Load error:', error)
      }
    }

    loadData()
  }, [setTags])

  const handleTagClick = async (tagId: string) => {
    if (!window.electronAPI) return

    setSelectedTag(tagId === selectedTag ? null : tagId)
    setLoading(true)

    try {
      if (tagId === selectedTag) {
        setTaggedFiles([])
      } else {
        const files = await window.electronAPI.getFilesByTagId(tagId)
        const tag = tags.find((t) => t.id === tagId)
        setTaggedFiles(
          files.map((file: any) => ({
            file,
            tag: tag || { id: tagId, name: '未知', color: '#888', categoryId: '' },
          }))
        )
      }
    } catch (error) {
      console.error('[TagView] Query error:', error)
      message.error('查询标签文件失败')
    } finally {
      setLoading(false)
    }
  }

  const renderTagList = () => {
    if (categories.length === 0 && tags.length === 0) {
      return (
        <Empty
          description="暂无分类标签"
          style={{ marginTop: 80 }}
        >
          <Text type="secondary">
            在"分类管理"中创建分类和标签
          </Text>
        </Empty>
      )
    }

    return (
      <div style={{ padding: 16 }}>
        {categories.map((category) => (
          <div key={category.id} style={{ marginBottom: 24 }}>
            <div
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: category.color,
                marginBottom: 8,
                padding: '4px 8px',
                borderLeft: `3px solid ${category.color}`,
              }}
            >
              {category.name}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingLeft: 12 }}>
              {category.children && category.children.map((sub: any) => (
                <Tag
                  key={sub.id}
                  color={sub.color}
                  style={{
                    cursor: 'pointer',
                    padding: '2px 8px',
                    fontSize: 13,
                  }}
                  onClick={() => handleTagClick(sub.id)}
                >
                  {sub.name}
                </Tag>
              ))}
            </div>
          </div>))}

        {tags
          .filter((tag) => !categories.some((cat) => cat.id === tag.categoryId))
          .map((tag) => (
            <Tag
              key={tag.id}
              color={tag.color}
              style={{
                cursor: 'pointer',
                marginBottom: 8,
                padding: '2px 8px',
                fontSize: 13,
              }}
              onClick={() => handleTagClick(tag.id)}
            >
              {tag.name}
            </Tag>
          ))}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', height: '100%' }}>
      <div
        style={{
          width: 280,
          borderRight: '1px solid #f0f0f0',
          overflow: 'auto',
        }}
      >
        {renderTagList()}
      </div>
      <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin />
          </div>
        ) : selectedTag ? (
          <div>
            <div style={{ marginBottom: 16 }}>
              <Text strong style={{ fontSize: 16 }}>
                标签: {tags.find((t) => t.id === selectedTag)?.name}
              </Text>
            </div>
            {taggedFiles.length === 0 ? (
              <Empty description="暂无标记此标签的文件" />
            ) : (
              <List
                dataSource={taggedFiles}
                renderItem={({ file, tag }) => (
                  <List.Item>
                    <List.Item.Meta
                      avatar={
                        file.isDirectory ? (
                          <FolderOutlined style={{ fontSize: 20, color: '#faad14' }} />
                        ) : (
                          <FileOutlined style={{ fontSize: 20, color: '#888' }} />
                        )
                      }
                      title={
                        <Text
                          style={{ cursor: 'pointer' }}
                          onClick={() => {
                            if (file.isDirectory) {
                              useAppStore.getState().setCurrentPath(file.path)
                            }
                          }}
                        >
                          {file.name}
                        </Text>
                      }
                      description={
                        <div>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {file.path} | {formatFileSize(file.size)} | {formatDate(file.modifiedAt)}
                          </Text>
                          <Tag color={tag.color} style={{ marginLeft: 8, fontSize: 11 }}>
                            {tag.name}
                          </Tag>
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            )}
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              height: 200,
              color: '#888',
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <RightOutlined style={{ fontSize: 24, marginBottom: 8 }} />
              <div>从左侧选择一个标签查看已标记的文件</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
