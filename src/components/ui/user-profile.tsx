import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { useNavigate } from 'react-router-dom'
import { User } from 'lucide-react'

interface UserProfileProps {
  onLoginClick: () => void
  className?: string
}

// Function to generate a color from email string
function generateColorFromString(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  
  // Generate a color with good contrast
  const hue = Math.abs(hash) % 360
  const saturation = 70 + (Math.abs(hash) % 20) // 70-90%
  const lightness = 45 + (Math.abs(hash) % 15)  // 45-60%
  
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`
}

// Function to get initials from email
function getInitials(email: string): string {
  const parts = email.split('@')[0].split(/[._-]/)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }
  return email[0].toUpperCase()
}

export function UserProfile({ onLoginClick, className }: UserProfileProps) {
  const { user, signOut } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()

  if (!user) {
    return (
      <div className={cn(
        "flex flex-col items-center justify-center p-6 bg-card  border-b border-gray-200 dark:border-gray-800",
        className
      )}>
        <div className="w-16 h-16 rounded-full bg-muted/70  flex items-center justify-center mb-4">
          <User className="w-10 h-10 text-muted-foreground" strokeWidth={1} />
        </div>
        <h2 className="text-lg font-semibold mb-2 text-gray-900 dark:text-gray-100">
          {t('auth.signIn')}
        </h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 text-center">
          {t('auth.signInDescription')}
        </p>
        <div className="flex gap-3">
          <Button onClick={onLoginClick} size="sm">
            {t('auth.signIn')}
          </Button>
        </div>
      </div>
    )
  }

  const avatarColor = generateColorFromString(user.email || '')
  const initials = getInitials(user.email || '')

  const handleManageRooms = () => {
    navigate('/admin')
  }

  return (
    <div className={cn(
      "flex flex-col items-center justify-center p-6 bg-card border-b border-gray-200 dark:border-gray-800",
      className
    )}>
      <div 
        className="w-16 h-16 rounded-full flex items-center justify-center text-white font-semibold text-xl mb-4"
        style={{ backgroundColor: avatarColor }}
      >
        {initials}
      </div>
      <h2 className="text-lg font-semibold mb-2 text-gray-900 dark:text-gray-100">
        {t('common.loggedInAs', { email: user.email })}
      </h2>
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 text-center">
        {user.email}
      </p>
      <div className="flex gap-3">
        <Button 
          size="sm"
          onClick={handleManageRooms} 
        >
          {t('common.manageRooms')}
        </Button>
        <Button 
          size="sm"
          onClick={signOut} 
          variant="outline" 
          className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          {t('common.signOut')}
        </Button>
      </div>
    </div>
  )
} 