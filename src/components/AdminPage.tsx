import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Users, DollarSign, Shield, LogIn, Trash2, Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { useAdminRooms } from '@/hooks/useRoomData'
import { useCreateRoom, useDeleteRoom } from '@/hooks/useMutations'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import AdminLogin from '@/components/admin/AdminLogin'

interface AdminRoom {
  id: number
  name: string
  created_at: string
  participant_count: number
  total_expenses: number
}

export default function AdminPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [showLoginModal, setShowLoginModal] = useState(false)
  const navigate = useNavigate()
  
  // Room data and mutations
  const { data: adminRooms, isLoading: adminRoomsLoading } = useAdminRooms(user?.id)
  const createRoomMutation = useCreateRoom()
  const deleteRoomMutation = useDeleteRoom()
  
  // Dialog states
  const [createRoomDialogOpen, setCreateRoomDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [roomToDelete, setRoomToDelete] = useState<AdminRoom | null>(null)
  const [newRoomName, setNewRoomName] = useState("")

  const handleCreateRoom = () => {
    if (!user) {
      setShowLoginModal(true)
      return
    }
    setCreateRoomDialogOpen(true)
  }

  const handleRoomPress = (roomId: number) => {
    console.log('Room pressed:', roomId)
    navigate(`/admin/room/${roomId}`)
  }

  const handleLoginClick = () => {
    setShowLoginModal(true)
  }

  const handleCreateRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !newRoomName.trim()) return

    try {
      await createRoomMutation.mutateAsync({
        name: newRoomName.trim(),
        admin_id: user.id,
      })

      setNewRoomName("")
      setCreateRoomDialogOpen(false)
    } catch (error) {
      console.error("Error creating room:", error)
    }
  }

  const handleDeleteClick = (e: React.MouseEvent, room: AdminRoom) => {
    e.stopPropagation()
    setRoomToDelete(room)
    setDeleteDialogOpen(true)
  }

  const deleteRoom = async () => {
    if (!roomToDelete) return

    try {
      await deleteRoomMutation.mutateAsync(roomToDelete.id)
      setDeleteDialogOpen(false)
      setRoomToDelete(null)
    } catch (error) {
      console.error("Error deleting room:", error)
    }
  }

  // Show loading state while fetching data
  if (adminRoomsLoading) {
    return (
      <div className="min-h-full bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
          <p className="text-muted-foreground">{t('common.loading')}</p>
        </div>
      </div>
    )
  }

  // Determine if we should show empty state
  const showEmptyState = !adminRooms || adminRooms.length === 0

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
            {adminRooms.map((room) => (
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
                            {room.participant_count}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <DollarSign className="w-4 h-4" />
                          <span>${room.total_expenses.toFixed(2)}</span>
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
                    <Button
                      size="sm"
                      variant="ghost"
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive hover:bg-destructive/10 p-1 h-8 w-8"
                      onClick={(e) => handleDeleteClick(e, room)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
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

      {/* Create Room Dialog */}
      <Dialog open={createRoomDialogOpen} onOpenChange={setCreateRoomDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.dashboard.createRoomTitle')}</DialogTitle>
            <DialogDescription>
              {t('admin.dashboard.createRoomDescription')}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateRoomSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="roomName">{t('admin.dashboard.roomName')}</Label>
              <Input
                id="roomName"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder={t('admin.dashboard.roomNamePlaceholder')}
                required
              />
            </div>
            <div className="flex justify-end space-x-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setCreateRoomDialogOpen(false)}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={createRoomMutation.isPending}>
                {createRoomMutation.isPending 
                  ? t('admin.dashboard.creating')
                  : t('common.create')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Room Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.dashboard.deleteRoom')}</DialogTitle>
            <DialogDescription>
              {t('admin.dashboard.deleteRoomConfirm', { name: roomToDelete?.name })}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end space-x-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setDeleteDialogOpen(false)
                setRoomToDelete(null)
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={deleteRoom}
              disabled={deleteRoomMutation.isPending}
            >
              {deleteRoomMutation.isPending 
                ? t('admin.dashboard.deleting')
                : t('common.delete')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
} 