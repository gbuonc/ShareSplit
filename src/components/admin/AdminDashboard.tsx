import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useAdminRooms } from '@/hooks/useRoomData'
import { useAdminRealtimeSync } from '@/hooks/useRealtimeSync'
import { useCreateRoom, useDeleteRoom } from '@/hooks/useMutations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Plus, Users, Coins, Trash2 } from 'lucide-react'
import { handleNavigation } from '@/lib/utils'

interface Room {
  id: number
  name: string
  created_at: string
  participant_count: number
  total_expenses: number
}

export default function AdminDashboard() {
  // React Query hooks
  const { user } = useAuth()
  const { data: rooms = [], isLoading: loading, error } = useAdminRooms(user?.id)
  const createRoomMutation = useCreateRoom()
  const deleteRoomMutation = useDeleteRoom()
  
  // Set up real-time synchronization for admin
  useAdminRealtimeSync({ 
    userId: user?.id, 
    enabled: !!user?.id 
  })
  
  // Local state for forms and dialogs
  const [newRoomName, setNewRoomName] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [roomToDelete, setRoomToDelete] = useState<Room | null>(null)
  
  const navigate = useNavigate()

  const createRoom = async () => {
    if (!user || !newRoomName.trim()) return

    try {
      await createRoomMutation.mutateAsync({
        name: newRoomName.trim(),
        admin_id: user.id
      })

      setNewRoomName('')
      setDialogOpen(false)
      // No need to manually refresh - React Query will handle it via cache invalidation
    } catch (error) {
      console.error('Error creating room:', error)
    }
  }

  const deleteRoom = async () => {
    if (!roomToDelete) return

    try {
      await deleteRoomMutation.mutateAsync(roomToDelete.id)
      setDeleteDialogOpen(false)
      setRoomToDelete(null)
      // No need to manually refresh - React Query will handle it via cache invalidation
    } catch (error) {
      console.error('Error deleting room:', error)
    }
  }

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    createRoom()
  }

  const handleDeleteClick = (e: React.MouseEvent, room: Room) => {
    e.stopPropagation() // Prevent card click navigation
    setRoomToDelete(room)
    setDeleteDialogOpen(true)
  }

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
        <p className="text-muted-foreground">Loading rooms...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <p className="text-destructive">Error loading rooms. Please try again.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
                      <div className="flex items-center gap-3 mb-1">
              <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            </div>
          <p className="text-muted-foreground">
            Manage your expense sharing rooms
          </p>
        </div>
        
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create Room
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Room</DialogTitle>
              <DialogDescription>
                Create a new expense sharing room for your group.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="roomName">Room Name</Label>
                <Input
                  id="roomName"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="e.g., Costa Rica Trip, Apartment Bills"
                  required
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={createRoomMutation.isPending}>
                  {createRoomMutation.isPending ? 'Creating...' : 'Create Room'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Room</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{roomToDelete?.name}"? This action cannot be undone and will delete all participants and expenses in this room.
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
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={deleteRoom}
              disabled={deleteRoomMutation.isPending}
            >
              {deleteRoomMutation.isPending ? 'Deleting...' : 'Delete Room'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {rooms.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <Users className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No rooms yet</h3>
            <p className="text-muted-foreground mb-4">
              Create your first expense sharing room to get started.
            </p>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Your First Room
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <Card 
              key={room.id}
              className="cursor-pointer hover:shadow-md transition-shadow relative group"
              onClick={() => handleNavigation(`/admin/room/${room.id}`, navigate)}
            >
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-lg truncate">{room.name}</CardTitle>
                    <CardDescription>
                      Created {new Date(room.created_at).toLocaleDateString()}
                    </CardDescription>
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
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center">
                    <Users className="mr-1 h-4 w-4 text-muted-foreground" />
                    <span>{room.participant_count} {room.participant_count === 1 ? 'participant' : 'participants'}</span>
                  </div>
                  <div className="flex items-center">
                    <Coins className="mr-1 h-4 w-4 text-muted-foreground" />
                    <span>{room.total_expenses.toFixed(2)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
} 