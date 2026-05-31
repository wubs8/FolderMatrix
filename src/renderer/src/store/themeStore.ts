import { create } from 'zustand'
import tinycolor from 'tinycolor2'

export interface ThemeConfig {
  bgType: 'color' | 'image'
  bgColor: string
  bgImage: string | null
  bgOpacity: number
  bgBlur: number
  uiBaseColor: string
  uiOpacity: number
  uiBlur: number
  cardBlur: number
  accentColor: string
  textColor: string
  isDark: boolean
  windowOpacity: number
}

export interface PresetDefinition {
  key: string
  label: string
  bgColor: string
  accentColor: string
  isDark: boolean
  description: string
}

const STORAGE_KEY = 'folderMatrixTheme'
const PRESET_KEY = 'folderMatrixPreset'

const PRESETS: PresetDefinition[] = [
  { key: 'light', label: '浅色默认', bgColor: '#f0f2f5', accentColor: '#4f46e5', isDark: false, description: '明亮清晰的默认风格' },
  { key: 'dark', label: '深色暗夜', bgColor: '#0f172a', accentColor: '#818cf8', isDark: true, description: '深邃护眼的暗色主题' },
  { key: 'macos', label: '仿 macOS', bgColor: '#e8e8ed', accentColor: '#007aff', isDark: false, description: 'macOS 毛玻璃风格' },
  { key: 'solarized-dark', label: 'Solarized', bgColor: '#002b36', accentColor: '#268bd2', isDark: true, description: '经典程序员低对比度护眼' },
  { key: 'catppuccin', label: 'Catppuccin', bgColor: '#1e1e2e', accentColor: '#cba6f7', isDark: true, description: '柔和暖色调高舒适度' },
  { key: 'one-dark', label: 'One Dark', bgColor: '#282c34', accentColor: '#61afef', isDark: true, description: 'VS Code 经典暗色' },
  { key: 'nord', label: 'Nord', bgColor: '#2e3440', accentColor: '#88c0d0', isDark: true, description: '北极蓝灰冷淡高级感' },
  { key: 'high-contrast', label: '高对比度', bgColor: '#000000', accentColor: '#ffff00', isDark: true, description: '极致可读性无障碍模式' },
  { key: 'vaporwave', label: 'Vaporwave', bgColor: '#0d0221', accentColor: '#ff6ec7', isDark: true, description: '霓虹渐变强烈视觉冲击' },
]

const DARK_UI_COLORS = {
  baseColor: '#1e293b',
  textPrimary: '#e2e8f0',
  textSecondary: '#94a3b8',
  textTertiary: '#64748b',
  borderLight: '#334155',
  borderHover: '#475569',
  shadowColor: 'rgba(0,0,0,0.4)',
}

function getPresetDefaults(preset: string): ThemeConfig {
  const base = { bgImage: null as string | null, bgType: 'color' as const, windowOpacity: 1 }
  switch (preset) {
    case 'light':
      return { ...base, bgColor: '#f0f2f5', bgOpacity: 1, bgBlur: 0, uiBaseColor: '#ffffff', uiOpacity: 0.9, uiBlur: 8, cardBlur: 15, accentColor: '#4f46e5', textColor: 'rgba(0,0,0,0.75)', isDark: false }
    case 'dark':
      return { ...base, bgColor: '#0f172a', bgOpacity: 1, bgBlur: 0, uiBaseColor: '#1e293b', uiOpacity: 0.92, uiBlur: 6, cardBlur: 12, accentColor: '#818cf8', textColor: 'rgba(255,255,255,0.85)', isDark: true }
    case 'macos':
      return { ...base, bgColor: '#e8e8ed', bgOpacity: 0.85, bgBlur: 0, uiBaseColor: 'rgba(255,255,255,0.65)', uiOpacity: 0.65, uiBlur: 12, cardBlur: 18, accentColor: '#007aff', textColor: 'rgba(0,0,0,0.75)', isDark: false }
    case 'solarized-dark':
      return { ...base, bgColor: '#002b36', bgOpacity: 1, bgBlur: 0, uiBaseColor: '#073642', uiOpacity: 0.92, uiBlur: 6, cardBlur: 12, accentColor: '#268bd2', textColor: 'rgba(255,255,255,0.82)', isDark: true }
    case 'catppuccin':
      return { ...base, bgColor: '#1e1e2e', bgOpacity: 1, bgBlur: 0, uiBaseColor: '#2a2a3c', uiOpacity: 0.92, uiBlur: 6, cardBlur: 12, accentColor: '#cba6f7', textColor: 'rgba(255,255,255,0.85)', isDark: true }
    case 'one-dark':
      return { ...base, bgColor: '#282c34', bgOpacity: 1, bgBlur: 0, uiBaseColor: '#21252b', uiOpacity: 0.92, uiBlur: 6, cardBlur: 12, accentColor: '#61afef', textColor: 'rgba(255,255,255,0.85)', isDark: true }
    case 'nord':
      return { ...base, bgColor: '#2e3440', bgOpacity: 1, bgBlur: 0, uiBaseColor: '#3b4252', uiOpacity: 0.92, uiBlur: 6, cardBlur: 12, accentColor: '#88c0d0', textColor: 'rgba(255,255,255,0.85)', isDark: true }
    case 'high-contrast':
      return { ...base, bgColor: '#000000', bgOpacity: 1, bgBlur: 0, uiBaseColor: '#1a1a1a', uiOpacity: 0.95, uiBlur: 0, cardBlur: 0, accentColor: '#ffff00', textColor: 'rgba(255,255,255,0.95)', isDark: true }
    case 'vaporwave':
      return { ...base, bgColor: '#0d0221', bgOpacity: 1, bgBlur: 0, uiBaseColor: '#1a0a2e', uiOpacity: 0.88, uiBlur: 4, cardBlur: 10, accentColor: '#ff6ec7', textColor: 'rgba(255,255,255,0.85)', isDark: true }
    default:
      return { ...base, bgColor: '#f0f2f5', bgOpacity: 1, bgBlur: 0, uiBaseColor: '#ffffff', uiOpacity: 0.9, uiBlur: 8, cardBlur: 15, accentColor: '#4f46e5', textColor: 'rgba(0,0,0,0.75)', isDark: false }
  }
}

function getContrastColor(bgColor: string, uiColor: string): string {
  const bg = tinycolor(bgColor)
  const ui = tinycolor(uiColor)
  const avgBrightness = (bg.getBrightness() + ui.getBrightness()) / 2
  if (avgBrightness < 128) return 'rgba(255, 255, 255, 0.85)'
  return 'rgba(0, 0, 0, 0.75)'
}

function loadSavedPreset(): string {
  try { return localStorage.getItem(PRESET_KEY) || 'light' } catch { return 'light' }
}

function loadCustomOverrides(): Partial<ThemeConfig> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    const overrides: Partial<ThemeConfig> = {}
    if (typeof parsed.bgOpacity === 'number') overrides.bgOpacity = parsed.bgOpacity
    if (typeof parsed.bgBlur === 'number') overrides.bgBlur = parsed.bgBlur
    if (typeof parsed.uiOpacity === 'number') overrides.uiOpacity = parsed.uiOpacity
    if (typeof parsed.uiBlur === 'number') overrides.uiBlur = parsed.uiBlur
    if (typeof parsed.bgColor === 'string') overrides.bgColor = parsed.bgColor
    if (typeof parsed.uiBaseColor === 'string') overrides.uiBaseColor = parsed.uiBaseColor
    if (typeof parsed.accentColor === 'string') overrides.accentColor = parsed.accentColor
    if (typeof parsed.bgImage === 'string') { overrides.bgImage = parsed.bgImage; overrides.bgType = 'image' }
    if (typeof parsed.windowOpacity === 'number') overrides.windowOpacity = parsed.windowOpacity
    if (typeof parsed.cardBlur === 'number') overrides.cardBlur = parsed.cardBlur
    return overrides
  } catch { return {} }
}

function saveOverrides(overrides: Partial<ThemeConfig>) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides)) } catch {}
}

function savePresetKey(key: string) {
  try { localStorage.setItem(PRESET_KEY, key) } catch {}
}

function computeFullTheme(presetKey: string, overrides: Partial<ThemeConfig>): ThemeConfig {
  const defaults = getPresetDefaults(presetKey)
  const merged: ThemeConfig = {
    ...defaults,
    ...overrides,
    bgImage: overrides.bgImage !== undefined ? overrides.bgImage : defaults.bgImage,
    bgType: overrides.bgImage ? 'image' : defaults.bgType,
    bgOpacity: overrides.bgOpacity ?? defaults.bgOpacity,
    bgBlur: overrides.bgBlur ?? defaults.bgBlur,
    uiOpacity: overrides.uiOpacity ?? defaults.uiOpacity,
    uiBlur: overrides.uiBlur ?? defaults.uiBlur,
    textColor: getContrastColor(
      overrides.bgColor || defaults.bgColor,
      overrides.uiBaseColor || defaults.uiBaseColor
    ),
  }
  return merged
}

interface ThemeState {
  presetKey: string
  overrides: Partial<ThemeConfig>
  theme: ThemeConfig
  setBgColor: (color: string) => void
  setBgImage: (imageUrl: string | null) => void
  setBgOpacity: (opacity: number) => void
  setBgBlur: (blur: number) => void
  setUiBaseColor: (color: string) => void
  setUiOpacity: (opacity: number) => void
  setUiBlur: (blur: number) => void
  setAccentColor: (color: string) => void
  setWindowOpacity: (opacity: number) => void
  setCardBlur: (blur: number) => void
  resetGlassEffects: () => void
  applyPreset: (presetKey: string) => void
  resetTheme: () => void
  getPresets: () => PresetDefinition[]
}

export const useThemeStore = create<ThemeState>((set, get) => {
  const savedPreset = loadSavedPreset()
  const overrides = loadCustomOverrides()
  const initialTheme = computeFullTheme(savedPreset, overrides)

  function updateAndApply(newOverrides: Partial<ThemeConfig>) {
    const { presetKey, overrides: oldOverrides } = get()
    const merged = { ...oldOverrides, ...newOverrides }
    saveOverrides(merged)
    const theme = computeFullTheme(presetKey, merged)
    set({ overrides: merged, theme })
    applyCSSVariables(theme)
  }

  return {
    presetKey: savedPreset,
    overrides,
    theme: initialTheme,

    setBgColor: (color: string) => updateAndApply({ bgColor: color, bgImage: null, bgType: 'color' }),
    setBgImage: (imageUrl: string | null) => updateAndApply({ bgImage: imageUrl, bgType: imageUrl ? 'image' : 'color' }),
    setBgOpacity: (opacity: number) => updateAndApply({ bgOpacity: opacity }),
    setBgBlur: (blur: number) => updateAndApply({ bgBlur: blur }),
    setUiBaseColor: (color: string) => updateAndApply({ uiBaseColor: color }),
    setUiOpacity: (opacity: number) => updateAndApply({ uiOpacity: opacity }),
    setUiBlur: (blur: number) => updateAndApply({ uiBlur: blur }),
    setAccentColor: (color: string) => updateAndApply({ accentColor: color }),

    setWindowOpacity: (opacity: number) => {
      updateAndApply({ windowOpacity: opacity })
      if (window.electronAPI) {
        window.electronAPI.setWindowOpacity(opacity)
      }
    },

    setCardBlur: (blur: number) => updateAndApply({ cardBlur: blur }),

    resetGlassEffects: () => {
      const { presetKey } = get()
      const defaults = getPresetDefaults(presetKey)
      updateAndApply({ bgBlur: defaults.bgBlur, bgOpacity: defaults.bgOpacity, uiBlur: defaults.uiBlur, cardBlur: defaults.cardBlur })
    },

    applyPreset: (key: string) => {
      const { overrides } = get()
      savePresetKey(key)
      const theme = computeFullTheme(key, overrides)
      set({ presetKey: key, theme })
      applyCSSVariables(theme)
    },

    resetTheme: () => {
      saveOverrides({})
      const key = 'light'
      savePresetKey(key)
      const theme = computeFullTheme(key, {})
      set({ presetKey: key, overrides: {}, theme })
      applyCSSVariables(theme)
      if (window.electronAPI) {
        window.electronAPI.setWindowOpacity(1)
      }
    },

    getPresets: () => PRESETS,
  }
})

export function applyCSSVariables(theme: ThemeConfig) {
  const root = document.documentElement
  root.style.setProperty('--theme-bg-type', theme.bgType)
  root.style.setProperty('--theme-bg-color', theme.bgColor)
  root.style.setProperty('--theme-bg-image', theme.bgImage || 'none')
  root.style.setProperty('--theme-bg-opacity', String(theme.bgOpacity))
  root.style.setProperty('--theme-bg-blur', `${theme.bgBlur}px`)
  root.style.setProperty('--theme-ui-base-color', theme.uiBaseColor)
  root.style.setProperty('--theme-ui-opacity', String(theme.uiOpacity))
  root.style.setProperty('--theme-ui-blur', `${theme.uiBlur}px`)
  root.style.setProperty('--theme-card-blur', `${theme.cardBlur}px`)
  root.style.setProperty('--theme-accent', theme.accentColor)
  root.style.setProperty('--theme-text-color', theme.textColor)

  const r = tinycolor(theme.accentColor).toRgb()
  root.style.setProperty('--theme-accent-rgb', `${r.r}, ${r.g}, ${r.b}`)

  if (theme.isDark) {
    root.setAttribute('data-theme', 'dark')
    root.style.setProperty('--bg-primary', theme.bgColor)
    root.style.setProperty('--bg-secondary', theme.uiBaseColor)
    root.style.setProperty('--bg-tertiary', 'color-mix(in srgb, var(--theme-ui-base-color) 85%, #000 15%)')
    root.style.setProperty('--bg-hover', 'color-mix(in srgb, var(--theme-ui-base-color) 92%, #fff 8%)')
    root.style.setProperty('--text-primary', DARK_UI_COLORS.textPrimary)
    root.style.setProperty('--text-secondary', DARK_UI_COLORS.textSecondary)
    root.style.setProperty('--text-tertiary', DARK_UI_COLORS.textTertiary)
    root.style.setProperty('--text-disabled', '#475569')
    root.style.setProperty('--border-light', DARK_UI_COLORS.borderLight)
    root.style.setProperty('--border-hover', DARK_UI_COLORS.borderHover)
    root.style.setProperty('--shadow-sm', `0 1px 2px ${DARK_UI_COLORS.shadowColor}`)
    root.style.setProperty('--shadow-md', `0 2px 8px ${DARK_UI_COLORS.shadowColor}`)
    root.style.setProperty('--shadow-lg', `0 4px 16px ${DARK_UI_COLORS.shadowColor}`)
    root.style.setProperty('--shadow-xl', `0 8px 24px ${DARK_UI_COLORS.shadowColor}`)
  } else {
    root.removeAttribute('data-theme')
    root.style.setProperty('--bg-primary', 'color-mix(in srgb, var(--theme-bg-color) 97%, transparent)')
    root.style.setProperty('--bg-secondary', 'color-mix(in srgb, var(--theme-ui-base-color) 98%, transparent)')
    root.style.setProperty('--bg-tertiary', 'color-mix(in srgb, var(--theme-ui-base-color) 90%, #000 5%)')
    root.style.setProperty('--bg-hover', 'color-mix(in srgb, var(--theme-ui-base-color) 92%, transparent)')
    root.style.setProperty('--text-primary', '#1e293b')
    root.style.setProperty('--text-secondary', '#64748b')
    root.style.setProperty('--text-tertiary', '#94a3b8')
    root.style.setProperty('--text-disabled', '#cbd5e1')
    root.style.setProperty('--border-light', '#e8ecf1')
    root.style.setProperty('--border-hover', '#d0d5dd')
    root.style.setProperty('--shadow-sm', '0 1px 2px rgba(0,0,0,0.04)')
    root.style.setProperty('--shadow-md', '0 2px 8px rgba(0,0,0,0.06)')
    root.style.setProperty('--shadow-lg', '0 4px 16px rgba(0,0,0,0.08)')
    root.style.setProperty('--shadow-xl', '0 8px 24px rgba(0,0,0,0.1)')
  }

  root.style.setProperty('--accent', theme.accentColor)
  root.style.setProperty('--bg-active', `color-mix(in srgb, var(--theme-accent) 18%, var(--bg-secondary))`)
  root.style.setProperty('--accent-light', `color-mix(in srgb, var(--theme-accent) 15%, transparent)`)
  root.style.setProperty('--accent-hover', `color-mix(in srgb, var(--theme-accent) 85%, #000 15%)`)
  root.style.setProperty('--accent-bg', `color-mix(in srgb, var(--theme-accent) 12%, transparent)`)
}

export function initTheme() {
  const savedPreset = loadSavedPreset()
  const overrides = loadCustomOverrides()
  const theme = computeFullTheme(savedPreset, overrides)
  applyCSSVariables(theme)
  if (overrides.windowOpacity !== undefined && window.electronAPI) {
    window.electronAPI.setWindowOpacity(overrides.windowOpacity)
  }
}
