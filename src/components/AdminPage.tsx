import { useState } from 'react'
import { Plus, Users, DollarSign, Shield, LogIn } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import AdminLogin from '@/components/admin/AdminLogin'

// Mock data for static layout
const mockRooms = [
  {
    id: 1,
    name: "Costa Rica Trip",
    participantCount: 6,
    totalBalance: 1247.50
  },
  {
    id: 2,
    name: "Apartment Bills",
    participantCount: 3,
    totalBalance: 892.30
  },
  {
    id: 3,
    name: "Weekend Getaway",
    participantCount: 4,
    totalBalance: 567.80
  }
]

export default function AdminPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [showLoginModal, setShowLoginModal] = useState(false)

  const handleCreateRoom = () => {
    console.log('Create Room clicked')
    // Add your action here
  }

  const handleRoomPress = (roomId: number) => {
    console.log('Room pressed:', roomId)
    // Navigate to room detail
  }

  const handleLoginClick = () => {
    setShowLoginModal(true)
  }

  // For demo purposes, show empty state when no rooms
  const showEmptyState = true // Change to true to see empty state

  return (
    <div className="min-h-full bg-background pb-20">
      {/* Header */}
      {!showEmptyState && 
        <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border/50">
          <div className="px-4 py-3">
            <h1 className="text-2xl font-bold text-foreground">
              {t('admin.dashboard.title')}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {t('admin.dashboard.subtitle')}
            </p>
          </div>
        </div>
      }

      {/* Content */}
      <div className="px-4 py-6">
        {showEmptyState ? (
          // Empty State - Different based on authentication status
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
            <div className="w-20 h-20 rounded-full bg-muted/50 flex items-center justify-center mb-6">
              {user ? (
                <Shield className="w-10 h-10 text-muted-foreground" />
              ) : (
                <LogIn className="w-10 h-10 text-muted-foreground" />
              )}
            </div>
            
            {user ? (
              // Logged in user - no rooms yet
              <>
                <h2 className="text-xl font-semibold text-foreground mb-2">
                  {t('admin.dashboard.noRooms.title')}
                </h2>
                <p className="text-muted-foreground mb-8 max-w-sm">
                  {t('admin.dashboard.noRooms.description')}
                </p>
                <Button 
                  onClick={handleCreateRoom}
                  size="lg"
                  className="rounded-full px-8"
                >
                  <Plus className="w-5 h-5 mr-2" />
                  {t('admin.dashboard.noRooms.action')}
                </Button>
              </>
            ) : (
              // Not logged in - need to sign up
              <>
                <h2 className="text-xl font-semibold text-foreground mb-2">
                  {t('admin.dashboard.notLoggedIn.title')}
                </h2>
                <p className="text-muted-foreground mb-8 max-w-sm">
                  {t('admin.dashboard.notLoggedIn.description')}
                </p>
                <Button 
                  onClick={handleLoginClick}
                  size="lg"
                  className="rounded-full px-8"
                >
                  <LogIn className="w-5 h-5 mr-2" />
                  {t('admin.dashboard.notLoggedIn.action')}
                </Button>
              </>
            )}
          </div>
        ) : (
          // Room List - iOS Style
          <div className="space-y-4">
            {mockRooms.map((room) => (
              <Card 
                key={room.id}
                className={cn(
                  "group cursor-pointer transition-all duration-200",
                  "hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]",
                  "border-border/50 hover:border-border",
                  "bg-card/50 backdrop-blur-sm"
                )}
                onClick={() => handleRoomPress(room.id)}
              >
                <CardContent className="px-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-foreground text-lg truncate">
                        {room.name}
                      </h3>
                      <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Users className="w-4 h-4" />
                          <span>
                            {room.participantCount}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <DollarSign className="w-4 h-4" />
                          <span>${room.totalBalance.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-muted/50 group-hover:bg-muted transition-colors">
                      <svg 
                        className="w-4 h-4 text-muted-foreground" 
                        fill="none" 
                        stroke="currentColor" 
                        viewBox="0 0 24 24"
                      >
                        <path 
                          strokeLinecap="round" 
                          strokeLinejoin="round" 
                          strokeWidth={2} 
                          d="M9 5l7 7-7 7" 
                        />
                      </svg>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Floating Action Button - iOS Style */}
      {!showEmptyState && 
        <div className="fixed bottom-20 right-4 z-50">
          <Button
            onClick={handleCreateRoom}
            size="lg"
            className={cn(
              "w-14 h-14 rounded-full shadow-lg",
              "bg-primary hover:bg-primary/90",
              "transition-all duration-200",
              "hover:scale-110 active:scale-95",
              "flex items-center justify-center p-0"
            )}
          >
            <Plus className="w-6 h-6" />
          </Button>
        </div>
      }

      {/* Login Modal */}
      <Dialog open={showLoginModal} onOpenChange={setShowLoginModal}>
        <DialogContent className="p-0 mt-10 border-none">
          <AdminLogin onSuccess={() => setShowLoginModal(false)} />
        </DialogContent>
      </Dialog>
    </div>
  )
} 