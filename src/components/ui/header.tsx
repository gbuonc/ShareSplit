import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { useParticipant } from '@/contexts/ParticipantContext'
import { useNavigate } from 'react-router-dom'
import { LogOut, User } from 'lucide-react'

interface HeaderProps {
  showAdminActions?: boolean
  showParticipantInfo?: boolean
}

export function Header({ showParticipantInfo = false }: HeaderProps) {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const { participantName, clearParticipant } = useParticipant()

  const handleLogoClick = () => {
    if (user) {
      navigate('/admin')
    } else {
      navigate('/rooms')
    }
  }

  const handleLogout = async () => {
    if (user) {
      signOut()
    } else {
      await clearParticipant()
    }
    navigate('/rooms')
  }

  return (
    <header className="border-b bg-white">
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          {/* Logo and App Name */}
          <div 
            className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity"
            onClick={handleLogoClick}
          >
            {/* Circular Logo Placeholder */}
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-lg">L</span>
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">LinkEase</h1>
              <p className="text-xs text-muted-foreground">Expense Sharing</p>
            </div>
          </div>

          {/* Right Side Actions */}
          <div className="flex items-center gap-2">
            {/* Participant Info */}
            {showParticipantInfo && participantName && (
              <div className="flex items-center gap-2 px-3 py-1 bg-muted rounded-full">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">{participantName}</span>
              </div>
            )}


            {/* Logout/Exit Button */}
            {(user || participantName) && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
              >
                
                {user ? 'Logout' : 'Leave room'}
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </header>
  )
} 