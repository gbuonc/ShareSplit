import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { supabase } from '@/lib/supabase'
import { handleNavigation } from '@/lib/utils'
import { usePWAState } from '@/hooks/usePWAState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowRight, Loader2 } from 'lucide-react'

export default function ParticipantWelcome() {
  const navigate = useNavigate()
  const { setParticipant } = useParticipant()
  const [isEntering, setIsEntering] = useState(false)
  const [error, setError] = useState('')

  // Extract query parameters
  const searchParams = new URLSearchParams(window.location.search)
  const token = searchParams.get('token') || ''
  const participantId = parseInt(searchParams.get('participantId') || '0')
  const roomId = parseInt(searchParams.get('roomId') || '0')
  const participantName = searchParams.get('participantName') || ''
  const roomName = searchParams.get('roomName') || ''

  // Use PWA state persistence
  usePWAState({
    token,
    participantId,
    roomId,
    participantName,
    roomName,
    isEntering
  })

  const handleEnterRoom = async () => {
    setIsEntering(true)
    setError('')

    try {
      // Try to mark token as used with optimistic locking
      const { data: participantCheck, error: checkError } = await supabase
        .from('participants')
        .select('token_used')
        .eq('id', participantId)
        .eq('access_token', token)
        .single()

      if (checkError) {
        setError('Failed to validate access link')
        setIsEntering(false)
        return
      }

      if (participantCheck.token_used) {
        setError('This access link has already been used')
        setIsEntering(false)
        return
      }

      // Mark token as used with optimistic locking
      const { error: updateError } = await supabase
        .from('participants')
        .update({ token_used: true })
        .eq('id', participantId)
        .eq('access_token', token)
        .eq('token_used', false) // Only update if not already used

      if (updateError) {
        // Double-check if token was used by another session
        const { data: refreshCheck, error: refreshError } = await supabase
          .from('participants')
          .select('token_used')
          .eq('id', participantId)
          .single()

        if (refreshError || (refreshCheck && refreshCheck.token_used)) {
          setError('This access link has already been used')
          setIsEntering(false)
          return
        }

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

  if (!token || !participantId || !roomId || !participantName || !roomName) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Invalid Access Link</CardTitle>
            <CardDescription>
              This access link appears to be invalid or has expired.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              className="w-full"
              onClick={() => navigate('/')}
            >
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Welcome!</CardTitle>
          <CardDescription>
            You have been invited to join{' '}
            <span className="font-bold">{roomName}</span>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Name:</span>
              <span className="text-sm text-muted-foreground">{participantName}</span>
            </div>
          </div>

          {error && (
            <div className="text-sm text-destructive">
              {error}
            </div>
          )}

          <Button
            className="w-full"
            onClick={handleEnterRoom}
            disabled={isEntering}
          >
            {isEntering ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Entering...
              </>
            ) : (
              <>
                Enter Room
                <ArrowRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
} 