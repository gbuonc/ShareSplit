import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTheme } from '../../hooks/useTheme'
import SwirlingEffectSpinner from './spinner'
import { useTranslation } from 'react-i18next'

interface ThemeSwitcherProps {
  className?: string
}

export function ThemeSwitcher({ className }: ThemeSwitcherProps) {
  const { theme, setTheme, loading } = useTheme()
  const { t } = useTranslation()

  const handleThemeToggle = () => {
    if (!loading) {
      setTheme(theme === 'light' ? 'dark' : 'light')
    }
  }

  if (loading) {
    return (
      <Button
        variant="ghost"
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
      onClick={handleThemeToggle}
      className={className}
    >

      {theme === 'light' ? (
        <>
        <span className="mr-2">{t('settings.light')}</span>
        <Sun className="h-[1.2rem] w-[1.2rem]" />
        </>
      ) : (
        <>
        <span className="mr-2">{t('settings.dark')}</span>
        <Moon className="h-[1.2rem] w-[1.2rem]" />
        </>
      )}
      <span className="sr-only">Toggle theme</span>
    </Button>
  )
} 