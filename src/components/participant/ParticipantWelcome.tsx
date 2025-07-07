import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Users, ArrowRight, Loader2 } from 'lucide-react'

interface ParticipantWelcomeProps {
  participantId: number
  participantName: string
  roomId: number
  roomName: string
  groupName: string | null
  token: string
}

export default function ParticipantWelcome({
  participantId,
  participantName,
  roomId,
  roomName,
  groupName,
  token
}: ParticipantWelcomeProps) {
  const navigate = useNavigate()
  const { setParticipant } = useParticipant()
  const [isEntering, setIsEntering] = useState(false)
  const [error, setError] = useState('')

  const handleEnterRoom = async () => {
    setIsEntering(true)
    setError('')

    try {
      // Mark token as used
      const { error: updateError } = await supabase
        .from('participants')
        .update({ token_used: true })
        .eq('access_token', token)

      if (updateError) {
        setError('Failed to activate access link')
        setIsEntering(false)
        return
      }

      // Set participant session
      setParticipant(participantId, roomId, participantName, token, roomName)

      // Navigate to room
      navigate('/room')

    } catch (error) {
      console.error('Error entering room:', error)
      setError('An unexpected error occurred')
      setIsEntering(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Users className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-xl">You're Invited!</CardTitle>
          <CardDescription>
            Ready to join your expense sharing room?
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Welcome Message */}
          <div className="text-center space-y-2">
            <p className="text-lg">
              Hi <span className="font-semibold text-primary">{participantName}</span>! 👋
            </p>
            <p className="text-muted-foreground">
              You have been invited to join{' '}
              <span className="font-medium text-foreground">{roomName}</span>
              {groupName && (
                <>
                  {' '}as a member of{' '}
                  <span className="font-medium text-foreground">{groupName}</span>
                </>
              )}
              .
            </p>
          </div>

          {/* Room Info Card */}
          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Room:</span>
              <span className="text-sm text-muted-foreground">{roomName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Your name:</span>
              <span className="text-sm text-muted-foreground">{participantName}</span>
            </div>
            {groupName && (
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Group:</span>
                <span className="text-sm text-muted-foreground">{groupName}</span>
              </div>
            )}
          </div>

          {/* Features List */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium">What you can do:</h4>
            <ul className="text-sm text-muted-foreground space-y-2">
              <li className="flex items-start gap-2">
                <span className="text-primary text-xs">•</span>
                <span>Add expenses you've paid for the group</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary text-xs">•</span>
                <span>View real-time balance calculations</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary text-xs">•</span>
                <span>See who owes what to whom</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary text-xs">•</span>
                <span>Track all group expenses in one place</span>
              </li>
            </ul>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {/* Enter Room Button */}
          <Button 
            onClick={handleEnterRoom}
            disabled={isEntering}
            className="w-full"
            size="lg"
          >
            {isEntering ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Entering room...
              </>
            ) : (
              <>
                Enter Room
                <ArrowRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>

          {/* Help Text */}
          <p className="text-xs text-center text-muted-foreground">
            This link can only be used once. After entering, you'll be able to participate in the room.
          </p>
        </CardContent>
      </Card>
    </div>
  )
} 