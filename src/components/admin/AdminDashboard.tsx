import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Plus, Users, DollarSign, Trash2 } from 'lucide-react'

interface Room {
  id: number
  name: string
  created_at: string
  participant_count: number
  total_expenses: number
}

export default function AdminDashboard() {
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [newRoomName, setNewRoomName] = useState('')
  const [createLoading, setCreateLoading] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [roomToDelete, setRoomToDelete] = useState<Room | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    fetchRooms()
  }, [])

  const fetchRooms = async () => {
    if (!user) return

    try {
      const { data, error } = await supabase
        .from('rooms')
        .select(`
          id,
          name,
          created_at,
          participants(count),
          expenses(amount)
        `)
        .eq('admin_id', user.id)
        .order('created_at', { ascending: false })

      if (error) throw error

      const roomsWithStats = data?.map(room => ({
        ...room,
        participant_count: room.participants?.length || 0,
        total_expenses: room.expenses?.reduce((sum: number, exp: { amount: number }) => sum + (exp.amount || 0), 0) || 0
      })) || []

      setRooms(roomsWithStats)
    } catch (error) {
      console.error('Error fetching rooms:', error)
    } finally {
      setLoading(false)
    }
  }

  const createRoom = async () => {
    if (!user || !newRoomName.trim()) return

    setCreateLoading(true)
    try {
      const { error } = await supabase
        .from('rooms')
        .insert([
          {
            name: newRoomName.trim(),
            admin_id: user.id
          }
        ])

      if (error) throw error

      setNewRoomName('')
      setDialogOpen(false)
      fetchRooms() // Refresh the list
    } catch (error) {
      console.error('Error creating room:', error)
    } finally {
      setCreateLoading(false)
    }
  }

  const deleteRoom = async () => {
    if (!roomToDelete) return

    setDeleteLoading(true)
    try {
      const { error } = await supabase
        .from('rooms')
        .delete()
        .eq('id', roomToDelete.id)
        .eq('admin_id', user?.id) // Extra security check

      if (error) throw error

      setDeleteDialogOpen(false)
      setRoomToDelete(null)
      fetchRooms() // Refresh the list
    } catch (error) {
      console.error('Error deleting room:', error)
    } finally {
      setDeleteLoading(false)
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

  // Debug: Clear SW and caches
  const clearSWAndCaches = async () => {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const reg of regs) {
        await reg.unregister();
      }
    }
    if ('caches' in window) {
      const cacheNames = await caches.keys();
      for (const name of cacheNames) {
        await caches.delete(name);
      }
    }
    window.location.reload();
  };

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
        <p className="text-muted-foreground">Loading rooms...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Debug button: only show in development */}
      {import.meta.env.MODE === 'development' && (
        <button
          onClick={clearSWAndCaches}
          style={{ position: 'fixed', bottom: 16, right: 16, zIndex: 1000, background: '#fff', border: '1px solid #ccc', borderRadius: 6, padding: '8px 12px', fontSize: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}
        >
          🧹 Clear PWA Cache
        </button>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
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
                  variant="outline" 
                  onClick={() => setDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={createLoading}>
                  {createLoading ? 'Creating...' : 'Create Room'}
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
              variant="outline" 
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
              disabled={deleteLoading}
            >
              {deleteLoading ? 'Deleting...' : 'Delete Room'}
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
                              onClick={() => navigate(`/admin/room/${room.id}`)}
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
                    <span>{room.participant_count} participants</span>
                  </div>
                  <div className="flex items-center">
                    <DollarSign className="mr-1 h-4 w-4 text-muted-foreground" />
                    <span>${room.total_expenses.toFixed(2)}</span>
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