import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { useNavigate } from 'react-router-dom'
import { User } from 'lucide-react'
import { Card } from './card'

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
      <Card className="flex flex-col items-center justify-center p-6">
        <div className="w-16 h-16 rounded-full bg-muted  flex items-center justify-center mb-4">
          <User className="w-10 h-10 text-muted-foreground" strokeWidth={1} />
        </div>
        <h2 className="text-lg font-semibold mb-2 text-foreground">
          {t('auth.signIn')}
        </h2>
        <p className="text-sm text-foreground mb-4 text-center">
          {t('auth.signInDescription')}
        </p>
        <div className="flex gap-3">
          <Button onClick={onLoginClick} size="sm">
            {t('auth.signIn')}
          </Button>
        </div>
      </Card>
    )
  }

  const avatarColor = generateColorFromString(user.email || '')
  const initials = getInitials(user.email || '')

  const handleManageRooms = () => {
    navigate('/admin')
  }

  return (
    <Card className="flex flex-col items-center justify-center p-6">
      <div 
        className="w-16 h-16 rounded-full flex items-center justify-center text-white font-semibold text-xl mb-4"
        style={{ backgroundColor: avatarColor }}
      >
        {initials}
      </div>
      <h2 className="text-lg font-semibold mb-2 text-foreground">
        {t('common.loggedInAs', { email: user.email })}
      </h2>
      <p className="text-sm text-foreground mb-4 text-center">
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
          className="text-foreground"
        >
          {t('common.signOut')}
        </Button>
      </div>
    </Card>
  )
} 