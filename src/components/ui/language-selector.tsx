import { usePreferences } from '@/hooks/usePreferences'
import { useTranslation } from 'react-i18next'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface LanguageSelectorProps {
  className?: string
}

export function LanguageSelector({ className }: LanguageSelectorProps) {
  const { currentLanguage, setLanguage } = usePreferences()
  const { t } = useTranslation()

  const languages = [
    { code: 'en', name: 'English' },
    { code: 'it', name: 'Italiano' },
  ]

  return (
    <Select value={currentLanguage} onValueChange={setLanguage}>
      <SelectTrigger className={className}>
        <SelectValue placeholder={t('common.language')} />
      </SelectTrigger>
      <SelectContent>
        {languages.map((lang) => (
          <SelectItem key={lang.code} value={lang.code}>
            {lang.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
} 