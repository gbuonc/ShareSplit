import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useUserPreferences } from '@/hooks/useStorage'
import type { Theme } from './theme'
import { PreferencesContext, type PreferencesContextType } from './preferences'

interface PreferencesProviderProps {
  children: React.ReactNode
}

export function PreferencesProvider({ children }: PreferencesProviderProps) {
  const { preferences, updatePreferences, loading } = useUserPreferences()
  const { i18n } = useTranslation()
  const [theme, setThemeState] = useState<Theme>('light')

  // Initialize theme from preferences
  useEffect(() => {
    if (!loading && preferences?.theme && (preferences.theme === 'light' || preferences.theme === 'dark')) {
      setThemeState(preferences.theme)
    }
  }, [preferences?.theme, loading])

  // Initialize language from preferences
  useEffect(() => {
    if (!loading && preferences?.language) {
      console.log('Setting language from preferences:', preferences.language)
      i18n.changeLanguage(preferences.language)
    }
  }, [preferences?.language, loading, i18n])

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

  const setLanguage = async (language: string) => {
    await i18n.changeLanguage(language)
    await updatePreferences({ language })
  }

  const value: PreferencesContextType = {
    theme,
    setTheme,
    currentLanguage: i18n.language,
    setLanguage,
    loading
  }

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  )
}

 