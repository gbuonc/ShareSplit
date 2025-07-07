import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Plus, Users, Calendar, LogIn, UserPlus, Key } from 'lucide-react'
import type { AccessedRoom } from '@/types/participant'

export default function RoomsPage() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const { accessedRooms, setParticipant } = useParticipant()
  const [accessCode, setAccessCode] = useState('')
  const [accessCodeLoading, setAccessCodeLoading] = useState(false)

  const handleAccessCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!accessCode.trim()) return

    setAccessCodeLoading(true)
    try {
      // Navigate to participant access with the code
      navigate(`/access/${accessCode.trim()}`)
    } catch (error) {
      console.error('Error with access code:', error)
    } finally {
      setAccessCodeLoading(false)
      setAccessCode('')
    }
  }

  const handleAccessedRoomClick = (room: AccessedRoom) => {
    // Set participant session and navigate to room
    setParticipant(room.participantId, room.roomId, room.participantName, room.accessToken, room.roomName)
    navigate('/room')
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Your Rooms</h1>
          <p className="text-muted-foreground">
            {user ? 'Manage your rooms and access shared expenses' : 'Access your expense sharing rooms'}
          </p>
        </div>
        
        <div className="flex gap-2">
          {!user && (
            <Button variant="outline" onClick={() => navigate('/admin/login')}>
              <LogIn className="mr-2 h-4 w-4" />
              Admin Login
            </Button>
          )}
          {user && (
            <>
              <Button variant="outline" onClick={() => navigate('/admin')}>
                <UserPlus className="mr-2 h-4 w-4" />
                Manage Rooms
              </Button>
              <Button variant="outline" onClick={signOut}>
                Logout
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Access Code Input */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            Enter Access Code
          </CardTitle>
          <CardDescription>
            Have an access code? Enter it here to join a room.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAccessCodeSubmit} className="flex gap-2">
            <Input
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              placeholder="Enter your access code"
              disabled={accessCodeLoading}
            />
            <Button type="submit" disabled={accessCodeLoading || !accessCode.trim()}>
              {accessCodeLoading ? 'Joining...' : 'Join Room'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Accessed Rooms */}
      {accessedRooms.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            <h2 className="text-xl font-semibold">Previously Accessed Rooms</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {accessedRooms.map((room) => (
              <Card 
                key={`accessed-${room.roomId}-${room.participantId}`} 
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => handleAccessedRoomClick(room)}
              >
                <CardHeader className="pb-3">
                  <CardTitle className="text-xl font-bold text-primary">
                    {room.roomName || `Room #${room.roomId}`}
                  </CardTitle>
                  <CardDescription className="text-base">
                    Joined as <span className="font-medium">{room.participantName}</span>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      {formatDate(room.accessedAt)}
                    </div>
                    <Button variant="ghost" size="sm">
                      Enter Room
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Admin Rooms Section */}
      {user && (
        <>
          {accessedRooms.length > 0 && <Separator />}
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="h-5 w-5" />
                <h2 className="text-xl font-semibold">Admin Actions</h2>
              </div>
            </div>
            
            <Card>
              <CardContent className="py-6 text-center">
                <UserPlus className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">Manage Your Rooms</h3>
                <p className="text-muted-foreground mb-4">
                  Create new rooms, manage participants, and track expenses.
                </p>
                <Button onClick={() => navigate('/admin')}>
                  <Plus className="mr-2 h-4 w-4" />
                  Go to Admin Dashboard
                </Button>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Empty state for users with no accessed rooms */}
      {accessedRooms.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center">
            <Key className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Welcome to LinkEase</h3>
            <p className="text-muted-foreground mb-4">
              Enter an access code above to join a room, or login as admin to manage your own rooms.
            </p>
            {!user && (
              <Button variant="outline" onClick={() => navigate('/admin/login')}>
                <LogIn className="mr-2 h-4 w-4" />
                Login as Admin
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
} 