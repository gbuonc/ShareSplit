import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTheme } from '../../hooks/useTheme'
import SwirlingEffectSpinner from './spinner'

interface ThemeSwitcherProps {
  className?: string
}

export function ThemeSwitcher({ className }: ThemeSwitcherProps) {
  const { theme, setTheme, loading } = useTheme()

  const handleThemeToggle = () => {
    if (!loading) {
      setTheme(theme === 'light' ? 'dark' : 'light')
    }
  }

  if (loading) {
    return (
      <Button
        variant="ghost"
        size="sm"
        disabled
        className={className}
      >
        <SwirlingEffectSpinner className="h-[2.2rem] w-[2.2rem]" />
      </Button>
    )
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleThemeToggle}
      className={className}
    >
      {theme === 'light' ? (
        <Moon className="h-[1.2rem] w-[1.2rem]" />
      ) : (
        <Sun className="h-[1.2rem] w-[1.2rem]" />
      )}
      <span className="sr-only">Toggle theme</span>
    </Button>
  )
} 