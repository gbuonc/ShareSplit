import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { supabase } from '@/lib/supabase'
import { handleNavigation } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowRight, Loader2 } from 'lucide-react'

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
  const { setParticipant } = useParticipant()
  const [isEntering, setIsEntering] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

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
      await setParticipant(participantId, roomId, participantName, token, roomName)

      // Use navigation utility
      handleNavigation('/room', navigate)

    } catch (error) {
      console.error('Error entering room:', error)
      setError('An unexpected error occurred')
      setIsEntering(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md relative">
        <CardHeader className="text-center pt-8">
          
          {/* Circular Logo Placeholder */}
          <div className="w-20 h-20 rounded-full bg-primary flex items-center justify-center absolute left-1/2 -translate-x-1/2 -top-10 margin-y-12">
              <span className="text-primary-foreground font-bold text-2xl ">L</span>
            </div>
          <CardTitle className="text-xl">Hi <span className="font-bold">{participantName}</span>!</CardTitle>
          <CardDescription>
          You have been invited to join{' '}
              <span className="font-bold">{roomName}</span>
              {groupName && (
                <>
                  {' '}as a member of{' '}
                  <span className="font-bold">{groupName}</span>
                </>
              )}
              .
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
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
            <strong>This link can only be used once.</strong><br />After entering, you'll be able to participate in the room.
          </p>
        </CardContent>
      </Card>
    </div>
  )
} 