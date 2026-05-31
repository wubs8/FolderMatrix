import React, { useCallback } from 'react'
import { Button, Typography, Slider, message, Tooltip } from 'antd'
import {
  BgColorsOutlined,
  PictureOutlined,
  ClearOutlined,
  HighlightOutlined,
  SunOutlined,
  MoonOutlined,
  EyeOutlined,
  ColumnWidthOutlined,
  BorderOutlined,
} from '@ant-design/icons'
import { useThemeStore, PresetDefinition } from '../../store/themeStore'
import { compressImage } from '../../utils/imageUtil'

const { Text } = Typography

function PresetCard({ preset, isActive, onSelect }: {
  preset: PresetDefinition
  isActive: boolean
  onSelect: () => void
}) {
  const textColor = preset.isDark ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.65)'
  const cardBg = preset.isDark ? preset.bgColor : '#ffffff'

  return (
    <Tooltip title={preset.description}>
      <div
        onClick={onSelect}
        style={{
          width: 72,
          padding: '8px 4px',
          borderRadius: 8,
          cursor: 'pointer',
          border: isActive ? '2px solid var(--theme-accent)' : '2px solid transparent',
          background: cardBg,
          boxShadow: isActive ? '0 0 0 2px var(--accent-bg)' : '0 1px 3px rgba(0,0,0,0.08)',
          transition: 'all 0.2s',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
        }}
      >
        {preset.isDark ? (
          <MoonOutlined style={{ color: '#818cf8', fontSize: 16 }} />
        ) : (
          <SunOutlined style={{ color: '#f59e0b', fontSize: 16 }} />
        )}
        <div style={{
          width: 18,
          height: 18,
          borderRadius: '50%',
          background: preset.accentColor,
          flexShrink: 0,
          border: '1px solid rgba(0,0,0,0.08)',
        }} />
        <Text style={{
          fontSize: 10,
          color: textColor,
          fontWeight: isActive ? 600 : 400,
          lineHeight: 1.2,
          textAlign: 'center',
        }}>
          {preset.label}
        </Text>
      </div>
    </Tooltip>
  )
}

export function ThemeSettings({ onClose }: { onClose?: () => void }) {
  const {
    theme, presetKey,
    setBgColor, setBgImage, setBgBlur,
    setUiBaseColor, setUiOpacity, setUiBlur, setAccentColor,
    setWindowOpacity,
    setCardBlur, resetGlassEffects,
    applyPreset, resetTheme, getPresets,
  } = useThemeStore()

  const presets = getPresets()

  const handleImageUpload = useCallback(async () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      try {
        const dataUrl = await compressImage(file, 1920, 0.85)
        setBgImage(dataUrl)
        message.success('背景图片已设置')
      } catch {
        message.error('图片处理失败，请重试')
      }
    }
    input.click()
  }, [setBgImage])

  return (
    <div style={{ fontSize: 13, lineHeight: 1.8, color: 'var(--text-primary)' }}>
      <div style={{ marginBottom: 20 }}>
        <Text strong style={{ fontSize: 14, color: 'var(--text-primary)' }}>主题预设</Text>
        <div style={{
          marginTop: 10,
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap' as const,
        }}>
          {presets.map((p) => (
            <PresetCard
              key={p.key}
              preset={p}
              isActive={presetKey === p.key}
              onSelect={() => applyPreset(p.key)}
            />
          ))}
        </div>
      </div>

      <div style={{ marginBottom: 20 }}>
        <Text strong style={{ fontSize: 14, color: 'var(--text-primary)' }}>背景设置</Text>
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' as const }}>
            <BgColorsOutlined />
            <Text style={{ width: 56, fontSize: 12, color: 'var(--text-secondary)' }}>背景底色</Text>
            <input
              type="color"
              value={theme.bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              style={{ width: 32, height: 26, border: 'none', cursor: 'pointer', padding: 0 }}
            />
            <Text style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>最外层背景底色</Text>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' as const }}>
            <PictureOutlined />
            <Text style={{ width: 56, fontSize: 12, color: 'var(--text-secondary)' }}>背景图片</Text>
            <Button size="small" icon={<PictureOutlined />} onClick={handleImageUpload}>
              上传图片
            </Button>
            {theme.bgImage && (
              <Button size="small" icon={<ClearOutlined />} onClick={() => setBgImage(null)}>
                移除图片
              </Button>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Text style={{ width: 56, fontSize: 12, color: 'var(--text-secondary)' }}>模糊度</Text>
            <Slider
              min={0}
              max={30}
              step={1}
              value={theme.bgBlur}
              onChange={setBgBlur}
              style={{ flex: 1 }}
            />
            <Text style={{ width: 30, fontSize: 11, color: 'var(--text-tertiary)', textAlign: 'right' as const }}>
              {theme.bgBlur}px
            </Text>
          </div>
        </div>
      </div>

      <div style={{ marginBottom: 20 }}>
        <Text strong style={{ fontSize: 14, color: 'var(--text-primary)' }}>窗口透明度</Text>
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ColumnWidthOutlined />
            <Text style={{ width: 56, fontSize: 12, color: 'var(--text-secondary)' }}>窗口透明度</Text>
            <Slider
              min={0.3}
              max={1}
              step={0.05}
              value={theme.windowOpacity}
              onChange={setWindowOpacity}
              style={{ flex: 1 }}
            />
            <Text style={{ width: 30, fontSize: 11, color: 'var(--text-tertiary)', textAlign: 'right' as const }}>
              {Math.round(theme.windowOpacity * 100)}%
            </Text>
          </div>
          <Text style={{ fontSize: 11, color: 'var(--text-tertiary)', paddingLeft: 66, marginTop: -4 }}>
            降低透明度可透过窗口看到桌面内容
          </Text>
        </div>
      </div>

      <div style={{ marginBottom: 20 }}>
        <Text strong style={{ fontSize: 14, color: 'var(--text-primary)' }}>UI 外观</Text>
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <HighlightOutlined />
            <Text style={{ width: 56, fontSize: 12, color: 'var(--text-secondary)' }}>强调色</Text>
            <input
              type="color"
              value={theme.accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              style={{ width: 32, height: 26, border: 'none', cursor: 'pointer', padding: 0 }}
            />
            <Text style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>主按钮、选中态、高亮条</Text>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BgColorsOutlined />
            <Text style={{ width: 56, fontSize: 12, color: 'var(--text-secondary)' }}>UI 底色</Text>
            <input
              type="color"
              value={theme.uiBaseColor}
              onChange={(e) => setUiBaseColor(e.target.value)}
              style={{ width: 32, height: 26, border: 'none', cursor: 'pointer', padding: 0 }}
            />
            <Text style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>卡片、列表、侧栏底色</Text>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Text style={{ width: 56, fontSize: 12, color: 'var(--text-secondary)' }}>不透明度</Text>
            <Slider
              min={0.3}
              max={1}
              step={0.05}
              value={theme.uiOpacity}
              onChange={setUiOpacity}
              style={{ flex: 1 }}
            />
            <Text style={{ width: 30, fontSize: 11, color: 'var(--text-tertiary)', textAlign: 'right' as const }}>
              {Math.round(theme.uiOpacity * 100)}%
            </Text>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <EyeOutlined />
            <Text style={{ width: 56, fontSize: 12, color: 'var(--text-secondary)' }}>UI 模糊</Text>
            <Slider
              min={0}
              max={20}
              step={1}
              value={theme.uiBlur}
              onChange={setUiBlur}
              style={{ flex: 1 }}
            />
            <Text style={{ width: 30, fontSize: 11, color: 'var(--text-tertiary)', textAlign: 'right' as const }}>
              {theme.uiBlur}px
            </Text>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BorderOutlined />
            <Text style={{ width: 56, fontSize: 12, color: 'var(--text-secondary)' }}>卡片模糊</Text>
            <Slider
              min={0}
              max={30}
              step={1}
              value={theme.cardBlur}
              onChange={setCardBlur}
              style={{ flex: 1 }}
            />
            <Text style={{ width: 30, fontSize: 11, color: 'var(--text-tertiary)', textAlign: 'right' as const }}>
              {theme.cardBlur}px
            </Text>
          </div>
        </div>
      </div>

      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        borderTop: '1px solid var(--border-light)',
        paddingTop: 12,
        paddingBottom: 4,
        gap: 8,
        flexWrap: 'wrap' as const,
      }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button size="small" onClick={() => { resetGlassEffects(); message.success('玻璃效果已重置') }}>
            重置玻璃效果
          </Button>
          <Button size="small" danger onClick={() => { resetTheme(); message.success('已恢复默认主题') }}>
            重置所有
          </Button>
        </div>
        {onClose && (
          <Button size="small" type="primary" onClick={onClose}>
            完成
          </Button>
        )}
      </div>
    </div>
  )
}
