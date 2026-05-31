import React, { useEffect, useRef, useState, useMemo } from 'react'
import { Spin, Empty, Segmented, Space, Typography, message } from 'antd'
import { LoadingOutlined } from '@ant-design/icons'
import { useAppStore } from '../../store/index'
import ReactEChartsCore from 'echarts-for-react/lib/core'
import * as echarts from 'echarts/core'
import { TreemapChart, PieChart, BarChart } from 'echarts/charts'
import { TooltipComponent, TitleComponent, GridComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { formatFileSize } from '../../utils/index'
import { DirectoryNode } from '@shared/types'

echarts.use([TreemapChart, PieChart, BarChart, TooltipComponent, TitleComponent, GridComponent, CanvasRenderer])

type ChartType = 'treemap' | 'pie' | 'bar'

interface ChartDataItem {
  name: string
  value: number
  path: string
  isDirectory: boolean
}

export function TreemapView() {
  const { currentPath, setCurrentPath } = useAppStore()
  const [loading, setLoading] = useState(false)
  const [children, setChildren] = useState<ChartDataItem[]>([])
  const [currentName, setCurrentName] = useState('')
  const [chartType, setChartType] = useState<ChartType>('treemap')
  const chartRef = useRef<ReactEChartsCore | null>(null)
  const loadIdRef = useRef(0)
  const prevPathRef = useRef('')

  useEffect(() => {
    if (!currentPath || !window.electronAPI) return

    const thisLoadId = ++loadIdRef.current
    prevPathRef.current = currentPath

    const loadData = async () => {
      setLoading(true)
      try {
        const { showHiddenFiles } = useAppStore.getState()
        const tree = await window.electronAPI.getDirectoryTreeShallow(currentPath, showHiddenFiles)
        if (thisLoadId !== loadIdRef.current) return

        setCurrentName(tree.name || currentPath)

        const items: ChartDataItem[] = (tree.children || [])
          .filter((child: DirectoryNode) => {
            if (child.size <= 0) return false
            return true
          })
          .slice(0, 200)
          .map((child: DirectoryNode) => ({
            name: child.name,
            value: child.size,
            path: child.path,
            isDirectory: child.isDirectory,
          }))
          .sort((a: ChartDataItem, b: ChartDataItem) => b.value - a.value)

        setChildren(items)
      } catch (error) {
        if (thisLoadId !== loadIdRef.current) return
        console.error('[TreemapView] Load error:', error)
        message.error('加载目录数据失败: ' + String(error))
        setChildren([])
      } finally {
        if (thisLoadId === loadIdRef.current) {
          setLoading(false)
        }
      }
    }

    loadData()
  }, [currentPath])

  const totalSize = useMemo(() => {
    return children.reduce((sum, item) => sum + item.value, 0) || 1
  }, [children])

  const topItems = useMemo(() => {
    return children.slice(0, 30)
  }, [children])

  const treemapOption = useMemo(() => {
    if (children.length === 0) return {}

    const treemapData = children.slice(0, 100).map((item) => ({
      name: item.name,
      value: item.value,
      path: item.path,
      isDirectory: item.isDirectory,
    }))

    return {
      title: {
        text: '矩形树图 - 空间占比',
        subtext: currentPath,
        left: 'center',
        textStyle: { fontSize: 14 },
        subtextStyle: { fontSize: 11, color: '#888' },
      },
      tooltip: {
        formatter: (params: any) => {
          const data = params.data
          if (!data) return ''
          const pct = ((data.value / totalSize) * 100).toFixed(1)
          const typeLabel = data.isDirectory ? '文件夹' : '文件'
          return `<strong>${data.name}</strong><br/>
类型: ${typeLabel}<br/>
大小: ${formatFileSize(data.value)}<br/>
占比: <strong style="color:#1677ff">${pct}%</strong>`
        },
      },
      series: [
        {
          type: 'treemap',
          data: treemapData,
          width: '94%',
          height: '82%',
          top: '12%',
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          label: {
            show: true,
            formatter: (params: any) => {
              const pct = ((params.value / totalSize) * 100).toFixed(1)
              const name = params.name.length > 8 ? params.name.slice(0, 8) + '..' : params.name
              return `${name}\n${pct}%`
            },
            fontSize: 11,
            lineHeight: 16,
          },
          itemStyle: {
            borderColor: '#fff',
            borderWidth: 2,
          },
          levels: [
            {
              colorSaturation: [0.3, 0.6],
              itemStyle: {
                borderColor: '#fff',
                borderWidth: 2,
                gapWidth: 2,
              },
            },
            {
              colorSaturation: [0.3, 0.5],
              itemStyle: {
                borderColor: '#f0f0f0',
                borderWidth: 1,
                gapWidth: 1,
              },
            },
          ],
          animationDuration: 300,
        },
      ],
    }
  }, [children, totalSize, currentPath])

  const pieOption = useMemo(() => {
    if (topItems.length === 0) return {}

    const pieData = topItems.slice(0, 20).map((item) => ({
      name: item.name,
      value: item.value,
      path: item.path,
    }))

    const otherValue = children.slice(20).reduce((sum, item) => sum + item.value, 0)
    if (otherValue > 0 && children.length > 20) {
      pieData.push({ name: '其他', value: otherValue, path: '' })
    }

    return {
      title: {
        text: '饼图 - 空间占比分布',
        subtext: currentPath,
        left: 'center',
        textStyle: { fontSize: 14 },
        subtextStyle: { fontSize: 11, color: '#888' },
      },
      tooltip: {
        formatter: (params: any) => {
          const pct = ((params.value / totalSize) * 100).toFixed(1)
          return `<strong>${params.name}</strong><br/>
大小: ${formatFileSize(params.value)}<br/>
占比: <strong style="color:#1677ff">${pct}%</strong>`
        },
      },
      series: [
        {
          type: 'pie',
          radius: ['30%', '60%'],
          center: ['50%', '55%'],
          data: pieData,
          label: {
            formatter: (params: any) => {
              const pct = ((params.value / totalSize) * 100).toFixed(1)
              const name = params.name.length > 6 ? params.name.slice(0, 6) + '..' : params.name
              return `${name}\n${pct}%`
            },
            fontSize: 11,
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)',
            },
          },
          animationDuration: 300,
        },
      ],
    }
  }, [topItems, children, totalSize, currentPath])

  const barOption = useMemo(() => {
    if (topItems.length === 0) return {}

    const barData = topItems.slice(0, 25).reverse()
    const names = barData.map((item) => item.name.length > 10 ? item.name.slice(0, 10) + '..' : item.name)
    const values = barData.map((item) => item.value)
    const percentages = barData.map((item) => ((item.value / totalSize) * 100).toFixed(1))

    return {
      title: {
        text: '柱状图 - 空间占比排行',
        subtext: currentPath,
        left: 'center',
        textStyle: { fontSize: 14 },
        subtextStyle: { fontSize: 11, color: '#888' },
      },
      tooltip: {
        formatter: (params: any) => {
          const idx = params.dataIndex
          const item = topItems.slice(0, 25).reverse()[idx]
          if (!item) return ''
          return `<strong>${item.name}</strong><br/>
大小: ${formatFileSize(values[idx])}<br/>
占比: <strong style="color:#1677ff">${percentages[idx]}%</strong>`
        },
      },
      grid: {
        left: '3%',
        right: '8%',
        bottom: '3%',
        top: '15%',
        containLabel: true,
      },
      xAxis: {
        type: 'value',
        axisLabel: {
          formatter: (val: number) => formatFileSize(val),
          fontSize: 10,
        },
      },
      yAxis: {
        type: 'category',
        data: names,
        axisLabel: { fontSize: 11 },
      },
      series: [
        {
          type: 'bar',
          data: values.map((val) => ({
            value: val,
            itemStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
                { offset: 0, color: '#1677ff' },
                { offset: 1, color: '#69b1ff' },
              ]),
            },
          })),
          label: {
            show: true,
            position: 'right',
            formatter: (params: any) => `${percentages[params.dataIndex]}%`,
            fontSize: 11,
          },
          barMaxWidth: 24,
          animationDuration: 300,
        },
      ],
    }
  }, [topItems, totalSize, currentPath])

  const getCurrentOption = () => {
    switch (chartType) {
      case 'treemap': return treemapOption
      case 'pie': return pieOption
      case 'bar': return barOption
    }
  }

  const onEvents = {
    click: (params: any) => {
      if (params.data?.path && params.data?.isDirectory !== false) {
        setCurrentPath(params.data.path)
      }
    },
  }

  if (children.length === 0 && !loading) {
    return <Empty description="此目录为空或无可显示数据" style={{ marginTop: 100 }} />
  }

  return (
    <div style={{ padding: 16, height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexShrink: 0 }}>
        <Space size={4} style={{ color: '#888', fontSize: 12 }}>
          <Typography.Text strong style={{ fontSize: 13 }}>
            {currentName || prevPathRef.current}
          </Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {loading ? (
              <span><LoadingOutlined style={{ marginRight: 4 }} />加载中...</span>
            ) : (
              <>| 共 {children.length} 项 | 总计: {formatFileSize(totalSize)}</>
            )}
          </Typography.Text>
        </Space>
        <Segmented<ChartType>
          value={chartType}
          onChange={(val) => setChartType(val)}
          options={[
            { value: 'treemap', label: '矩形树图' },
            { value: 'pie', label: '饼图' },
            { value: 'bar', label: '柱状图' },
          ]}
        />
      </div>
      <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        {children.length > 0 && (
          <ReactEChartsCore
            ref={chartRef}
            echarts={echarts}
            option={getCurrentOption()}
            style={{ height: '100%', width: '100%' }}
            onEvents={onEvents}
            notMerge
            lazyUpdate
          />
        )}
        {children.length === 0 && loading && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
            <Spin tip="加载目录数据中..." />
          </div>
        )}
      </div>
      <div style={{ textAlign: 'center', color: '#888', fontSize: 12, marginTop: 8, flexShrink: 0 }}>
        {chartType === 'treemap' && '点击文件夹矩形块可进入对应目录 | 矩形面积代表文件/文件夹大小'}
        {chartType === 'pie' && '点击扇形可进入对应目录 | 鼠标悬停查看详情'}
        {chartType === 'bar' && '点击柱状条可进入对应目录 | 显示前25项排行'}
      </div>
    </div>
  )
}