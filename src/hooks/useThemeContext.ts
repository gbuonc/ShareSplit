import { useContext } from 'react'
import { PreferencesContext } from '@/contexts/preferences'

export function useTheme() {
  const context = useContext(PreferencesContext)
  if (context === undefined) {
    throw new Error('useTheme must be used within a PreferencesProvider')
  }
  return {
    theme: context.theme,
    setTheme: context.setTheme,
    loading: context.loading
  }
} 