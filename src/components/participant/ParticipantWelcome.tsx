import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { supabase } from '@/lib/supabase'
import { handleNavigation } from '@/lib/utils'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function ParticipantWelcome() {
  const navigate = useNavigate()
  const { setParticipant } = useParticipant()
  const [isEntering, setIsEntering] = useState(false)
  const [error, setError] = useState('')
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  // Extract query parameters
  const searchParams = new URLSearchParams(window.location.search)
  const token = searchParams.get('token') || ''
  const participantId = parseInt(searchParams.get('participantId') || '0')
  const roomId = parseInt(searchParams.get('roomId') || '0')
  const participantName = searchParams.get('participantName') || ''
  const roomName = searchParams.get('roomName') || ''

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
        setError(t('participant.errors.validateAccess'))
        setIsEntering(false)
        return
      }

      if (participantCheck.token_used) {
        setError(t('participant.errors.tokenUsed'))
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
          setError(t('participant.errors.tokenUsed'))
          setIsEntering(false)
          return
        }

        setError(t('participant.errors.activateAccess'))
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
      setError(t('participant.errors.enterRoom'))
      setIsEntering(false)
    }
  }

  if (!token || !participantId || !roomId || !participantName || !roomName) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>{t('participant.invalidAccess.title')}</CardTitle>
            <CardDescription>
              {t('participant.invalidAccess.description')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              className="w-full"
              onClick={() => navigate('/')}
            >
              {t('common.backToHome')}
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
          <CardTitle>{t('welcome.title', { name: participantName })}</CardTitle>
          <CardDescription>{t('welcome.aboutToJoin', { roomName })}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t('welcome.features.title')}
          </p>
          <ul className="text-sm text-muted-foreground list-disc list-inside space-y-2">
            <li>{t('welcome.features.addExpenses')}</li>
            <li>{t('welcome.features.seeSpending')}</li>
            <li>{t('welcome.features.trackBalances')}</li>
            <li>{t('welcome.features.realTime')}</li>
          </ul>
          <Button
            className="w-full"
            onClick={handleEnterRoom}
            disabled={isEntering}
          >
            {isEntering ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t('common.entering')}
              </>
            ) : (
              <>
                {t('common.enterRoom')}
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