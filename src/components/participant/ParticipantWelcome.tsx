import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { supabase } from '@/lib/supabase'
import { handleNavigation } from '@/lib/utils'
import { usePWAState } from '@/hooks/usePWAState'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowRight, Loader2 } from 'lucide-react'
import { isPWA } from '@/lib/utils'
import { useEffect } from 'react'

export default function ParticipantWelcome() {
  const navigate = useNavigate()
  const { setParticipant } = useParticipant()
  const [isEntering, setIsEntering] = useState(false)
  const [error, setError] = useState('')
  const queryClient = useQueryClient()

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

  // --- PWA onboarding logic ---
  const [showPWABanner, setShowPWABanner] = useState(false)

  useEffect(() => {
    // If not in PWA and all required params are present, update the URL to include them
    if (!isPWA() && token && participantId && roomId && participantName && roomName) {
      const params = new URLSearchParams({
        token,
        participantId: participantId.toString(),
        roomId: roomId.toString(),
        participantName,
        roomName,
      })
      // Only update if params are not already in the URL
      if (window.location.search !== `?${params.toString()}`) {
        window.history.replaceState({}, '', `?${params.toString()}`)
      }
      setShowPWABanner(true)
    }
  }, [token, participantId, roomId, participantName, roomName])

  // Only allow room entry in PWA context
  const canEnterRoom = isPWA() || !showPWABanner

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

      // Invalidate all relevant caches
      queryClient.invalidateQueries({ queryKey: ['validate-token'] })
      queryClient.invalidateQueries({ queryKey: ['room', roomId.toString()] })
      queryClient.invalidateQueries({ queryKey: ['participant-data'] })
      queryClient.invalidateQueries({ queryKey: ['admin-rooms'] })

      // Set participant context and navigate to room
      await setParticipant(participantId, roomId, participantName, token, roomName)
      handleNavigation(`/room/${roomId}`, navigate)
    } catch (error) {
      console.error('Error entering room:', error)
      setError('Failed to enter room')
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
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle>Welcome, {participantName}!</CardTitle>
          <CardDescription>You're about to join {roomName}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {showPWABanner && !isPWA() && (
            <div className="bg-yellow-100 border border-yellow-300 text-yellow-800 rounded p-3 mb-4 text-sm">
              <b>For the best experience, install this app as a PWA before entering the room.</b><br />
              Tap <b>Share</b> &rarr; <b>Add to Home Screen</b> (iOS) or <b>Install App</b> (Android/Chrome).<br />
              <span className="block mt-2">After installing, open the app from your home screen to join the room directly.</span>
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            Once you enter the room, you'll be able to:
          </p>
          <ul className="text-sm text-muted-foreground list-disc list-inside space-y-2">
            <li>Add your expenses</li>
            <li>See the group's total spending</li>
            <li>Track who owes what</li>
            <li>Get real-time updates</li>
          </ul>
          <Button
            className="w-full"
            onClick={handleEnterRoom}
            disabled={isEntering || !canEnterRoom}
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
          {error && (
            <p className="text-sm text-destructive text-center">{error}</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
} 