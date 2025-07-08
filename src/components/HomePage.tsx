import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { InstallButton, IOSInstallInstructions } from '@/components/ui/install-button'

export default function HomePage() {
  const navigate = useNavigate()
  const { participantId, roomId, accessedRooms, isLoading } = useParticipant()
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')

  useEffect(() => {
    // Wait for localStorage loading to complete
    if (isLoading) return
    
    // If user already has a participant session, redirect to room
    if (participantId && roomId) {
      navigate('/room')
      return
    }
    
    // If user has accessed rooms before, redirect to rooms page
    if (accessedRooms.length > 0) {
      navigate('/rooms')
      return
    }
  }, [participantId, roomId, accessedRooms, isLoading, navigate])

  // Show loading while context initializes
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim()) {
      setCodeError('Please enter your access code.')
      return
    }
    // Optionally: add more validation for code format here
    setCodeError('')
    navigate(`/access/${code.trim()}`)
  }

  return (
    <div className="container mx-auto px-4 py-16 max-w-4xl">
      
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold tracking-tight text-foreground mb-4">
                        Welcome to LinkEase
        </h1>
        <p className="text-xl text-muted-foreground mb-8">
          The easiest way to track shared expenses with friends, family, and groups.
        </p>
        
        {/* PWA Install Button */}
        <div className="flex justify-center mb-6">
          <InstallButton variant="default" size="lg" />
        </div>
      </div>
      {/* Join Room by Code Section */}
      <div className="mb-10 max-w-md mx-auto bg-white rounded-lg shadow p-6 border border-muted">
        <h2 className="text-2xl font-bold mb-2 text-center">Join a Room</h2>
        <p className="text-muted-foreground mb-4 text-center">Enter the code provided by your group admin to join your expense room.</p>
        <form onSubmit={handleJoinRoom} className="flex flex-col gap-3">
          <input
            type="text"
            value={code}
            onChange={e => setCode(e.target.value)}
            placeholder="Enter access code"
            className="border rounded px-3 py-2 text-lg focus:outline-none focus:ring focus:border-primary"
            autoFocus
          />
          {codeError && <div className="text-destructive text-sm">{codeError}</div>}
          <Button
            type="submit"
          >
            Join Room
          </Button>
        </form>
      </div>

      {/* iOS Install Instructions */}
      <IOSInstallInstructions />

      <div className="grid md:grid-cols-2 gap-8 mb-12">
        <Card>
          <CardHeader>
            <CardTitle>👥 For Participants</CardTitle>
            <CardDescription>
              Got an invitation link? Join a room and start tracking expenses.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Click the unique link shared by your group organizer to join your expense sharing room.
              No account needed!
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>⚙️ For Organizers</CardTitle>
            <CardDescription>
              Create and manage expense sharing rooms for your groups.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Set up rooms, invite participants, and track everyone's expenses and balances.
            </p>
            <Button 
              onClick={() => navigate('/admin/login')}
              className="w-full"
            >
              Admin Login
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="text-center text-sm text-muted-foreground">
        <p>
                      LinkEase makes expense sharing effortless. Participants join with just a link,
          no apps to download or accounts to create.
        </p>
        <p className="mt-2">
          ✨ <strong>Tip:</strong> Install this web app on your phone for the best experience!
        </p>
      </div>
    </div>
  )
} 