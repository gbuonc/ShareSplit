import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { useParticipant } from '@/contexts/ParticipantContext'
import { useNavigate } from 'react-router-dom'
import { LogOut, User } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLanguage } from '@/hooks/useLanguage'

interface HeaderProps {
  showAdminActions?: boolean
  showParticipantInfo?: boolean
}

export function Header({ showParticipantInfo = false }: HeaderProps) {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const { participantName, clearParticipant } = useParticipant()
  const { t } = useTranslation()
  const { currentLanguage, setLanguage } = useLanguage()

  const handleLogoClick = () => {
    navigate('/')
  }

  const handleLogout = async () => {
    if (user) {
      signOut()
    } else {
      await clearParticipant()
    }
    navigate('/')
  }

  return (
    <header className="border-b bg-background">
      <div className="container mx-auto pl-4 pr-2 py-3">
        <div className="flex items-center justify-between">
          {/* Logo and App Name */}
          <div 
            className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity"
            onClick={handleLogoClick}
            title={t('header.backToHome')}
          >
            {/* Circular Logo Placeholder */}
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-lg">S</span>
            </div>
          </div>

          {/* Right Side Actions */}
          <div className="flex items-center gap-4">
            {/* Language Selection */}
            <div className="flex items-center gap-2 text-sm">
              <button
                onClick={() => setLanguage('it')}
                className={`hover:text-primary transition-colors ${currentLanguage === 'it' ? 'text-primary font-medium' : 'text-muted-foreground'}`}
                aria-label={t('header.switchToItalian')}
              >
                IT
              </button>
              <span className="text-muted-foreground">|</span>
              <button
                onClick={() => setLanguage('en')}
                className={`hover:text-primary transition-colors ${currentLanguage === 'en' ? 'text-primary font-medium' : 'text-muted-foreground'}`}
                aria-label={t('header.switchToEnglish')}
              >
                EN
              </button>
            </div>

            {/* Participant Info */}
            {showParticipantInfo && participantName && (
              <div className="flex items-center gap-2 px-3 py-1 bg-muted rounded-full">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">{t('header.participant', { name: participantName })}</span>
              </div>
            )}

            {/* Logout/Exit Button */}
            {(user || participantName) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                title={t('header.logoutTooltip')}
                aria-label={t('header.logoutAriaLabel')}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  )
} 