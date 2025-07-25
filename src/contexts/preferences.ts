import { createContext } from 'react'
import type { Theme } from './theme'

export interface PreferencesContextType {
  theme: Theme
  setTheme: (theme: Theme) => Promise<void>
  currentLanguage: string
  setLanguage: (language: string) => Promise<void>
  loading: boolean
}

export const PreferencesContext = createContext<PreferencesContextType | undefined>(undefined) 