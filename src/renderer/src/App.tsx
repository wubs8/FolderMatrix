import React, { useEffect } from 'react'
import { Layout } from './components/Layout/index'
import { useAppStore } from './store/index'
import { useThemeStore } from './store/themeStore'
import { BackgroundLayer } from './components/BackgroundLayer/index'
import './App.css'

function App() {
  const theme = useThemeStore((s) => s.theme)

  useEffect(() => {
    const loadInitialData = async () => {
      if (!window.electronAPI) return

      try {
        const disks = await window.electronAPI.getDiskInfo()
        if (disks.length > 0) {
          useAppStore.getState().setCurrentPath(disks[0].path)
        } else {
          const fallbackPath = 'C:\\'
          useAppStore.getState().setCurrentPath(fallbackPath)
        }

        const bookmarks = await window.electronAPI.getBookmarks()
        const tags = await window.electronAPI.getTags()
        useAppStore.getState().setBookmarks(bookmarks)
        useAppStore.getState().setTags(tags)
      } catch (error) {
        console.error('[App] Initialization error:', error)
        const fallbackPath = 'C:\\'
        useAppStore.getState().setCurrentPath(fallbackPath)
      }
    }

    loadInitialData()
  }, [])

  const hasImage = theme.bgImage !== null
  const uiBg = hasImage
    ? `color-mix(in srgb, var(--bg-secondary) calc(${theme.uiOpacity * 100}%), transparent)`
    : 'var(--bg-primary)'

  return (
    <>
      <BackgroundLayer />
      <div
        className="app-container"
        style={{
          background: uiBg,
          backdropFilter: theme.uiBlur > 0 ? `blur(${theme.uiBlur}px)` : undefined,
          WebkitBackdropFilter: theme.uiBlur > 0 ? `blur(${theme.uiBlur}px)` : undefined,
          color: 'var(--theme-text-color)',
        }}
      >
        <Layout />
      </div>
    </>
  )
}

export default App
