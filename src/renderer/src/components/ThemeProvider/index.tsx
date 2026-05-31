import React from 'react'
import { ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { useThemeStore } from '../../store/themeStore'

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useThemeStore((s) => s.theme)

  const antTheme = {
    token: {
      colorPrimary: theme.accentColor,
      colorBgContainer: theme.uiBaseColor,
      colorBgElevated: theme.uiBaseColor,
      colorBorder: theme.isDark ? '#334155' : '#e8ecf1',
      colorBorderSecondary: theme.isDark ? '#334155' : '#e8ecf1',
      colorFillAlter: theme.isDark ? '#1a2332' : '#f5f6f8',
      colorFillContent: theme.isDark ? '#1e293b' : '#f0f1f3',
      colorText: theme.isDark ? '#e2e8f0' : '#1e293b',
      colorTextSecondary: theme.isDark ? '#94a3b8' : '#64748b',
      colorTextTertiary: theme.isDark ? '#64748b' : '#94a3b8',
      borderRadius: 8,
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    },
  }

  return (
    <ConfigProvider locale={zhCN} theme={antTheme}>
      {children}
    </ConfigProvider>
  )
}
