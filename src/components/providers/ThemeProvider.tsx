'use client'

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'

export type ThemeType = 'theme-purple-dark' | 'theme-rose-dark' | 'theme-green-dark' | 'theme-amber-dark' | 'theme-light' | 'theme-green-light'

export const LIGHT_THEMES: ThemeType[] = ['theme-light', 'theme-green-light']
const ALL_THEMES: ThemeType[] = ['theme-purple-dark', 'theme-rose-dark', 'theme-green-dark', 'theme-amber-dark', 'theme-light', 'theme-green-light']

interface ThemeContextValue {
  theme: ThemeType
  setTheme: (theme: ThemeType) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

// Pure DOM helper — safe at module scope, avoids being re-created per render
function applyTheme(newTheme: ThemeType) {
  const root = document.documentElement
  root.classList.remove(...ALL_THEMES)
  root.classList.add(newTheme)

  // Add/remove dark mode helper for tailwind classes (e.g. dark:bg-input/30)
  if (LIGHT_THEMES.includes(newTheme)) {
    root.classList.remove('dark')
  } else {
    root.classList.add('dark')
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeType>('theme-purple-dark')

  useEffect(() => {
    const saved = localStorage.getItem('fv-theme') as ThemeType
    if (saved && ALL_THEMES.includes(saved)) {
      setThemeState(saved)
      applyTheme(saved)
    } else {
      applyTheme('theme-purple-dark')
    }
  }, [])

  const setTheme = (newTheme: ThemeType) => {
    setThemeState(newTheme)
    localStorage.setItem('fv-theme', newTheme)
    applyTheme(newTheme)
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useAppTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useAppTheme must be used inside ThemeProvider')
  return ctx
}
