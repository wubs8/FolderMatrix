import React from 'react'
import { useThemeStore } from '../../store/themeStore'

export function BackgroundLayer() {
  const theme = useThemeStore((s) => s.theme)

  return (
    <div
      id="app-background"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 0,
        pointerEvents: 'none',
        backgroundColor: theme.bgColor,
        backgroundImage: theme.bgImage ? `url(${theme.bgImage})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        opacity: theme.bgImage ? theme.bgOpacity : 1,
        filter: theme.bgBlur > 0 ? `blur(${theme.bgBlur}px)` : undefined,
        transition: 'opacity 0.3s, filter 0.3s, background-color 0.3s',
      }}
    />
  )
}
