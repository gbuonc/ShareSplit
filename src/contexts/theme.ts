import { createContext } from 'react'

type Theme = 'light' | 'dark'

interface ThemeContextType {
  theme: Theme
  setTheme: (theme: Theme) => Promise<void>
  loading: boolean
}

export const ThemeContext = createContext<ThemeContextType | undefined>(undefined)
export type { Theme, ThemeContextType } 