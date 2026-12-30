'use client'

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'

export type ThemeType = 'day' | 'night'

interface ThemeContextValue {
  theme: ThemeType
  setTheme: (theme: ThemeType) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function applyTheme(theme: ThemeType) {
  const night = theme === 'night'
  document.documentElement.classList.toggle('theme-night', night)
  // Tailwind's own dark: classes
  document.documentElement.classList.toggle('dark', night)
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeType>('day')

  useEffect(() => {
    if (localStorage.getItem('fv-theme') === 'night') {
      setThemeState('night')
      applyTheme('night')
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
