import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { InstallButton, IOSInstallInstructions } from '@/components/ui/install-button'

export default function HomePage() {
  const navigate = useNavigate()
  const { participantId, roomId } = useParticipant()

  useEffect(() => {
    // If user already has a participant session, redirect to room
    if (participantId && roomId) {
      navigate('/room')
    }
  }, [participantId, roomId, navigate])

  return (
    <div className="container mx-auto px-4 py-16 max-w-4xl">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold tracking-tight text-foreground mb-4">
          Welcome to SplitEx
        </h1>
        <p className="text-xl text-muted-foreground mb-8">
          The easiest way to track shared expenses with friends, family, and groups.
        </p>
        
        {/* PWA Install Button */}
        <div className="flex justify-center mb-6">
          <InstallButton variant="default" size="lg" />
        </div>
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
          SplitEx makes expense sharing simple. Participants join with just a link,
          no apps to download or accounts to create.
        </p>
        <p className="mt-2">
          ✨ <strong>Tip:</strong> Install this web app on your phone for the best experience!
        </p>
      </div>
    </div>
  )
} 