import React, { useEffect, useState } from 'react'
import { useUserPreferences } from '@/hooks/useStorage'
import { ThemeContext, type Theme } from './theme'

interface ThemeProviderProps {
  children: React.ReactNode
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const { preferences, updatePreferences, loading } = useUserPreferences()
  const [theme, setThemeState] = useState<Theme>('light')

  // Initialize theme from preferences
  useEffect(() => {
    if (!loading && preferences?.theme && (preferences.theme === 'light' || preferences.theme === 'dark')) {
      setThemeState(preferences.theme)
    }
  }, [preferences?.theme, loading])

  // Apply theme to document only after preferences are loaded
  useEffect(() => {
    if (!loading) {
      const root = window.document.documentElement
      root.classList.remove('light', 'dark')
      root.classList.add(theme)
    }
  }, [theme, loading])

  const setTheme = async (newTheme: Theme) => {
    setThemeState(newTheme)
    await updatePreferences({ theme: newTheme })
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, loading }}>
      {children}
    </ThemeContext.Provider>
  )
} 