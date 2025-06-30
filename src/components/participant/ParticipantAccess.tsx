import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { supabase } from '@/lib/supabase'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function ParticipantAccess() {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const { setParticipant } = useParticipant()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (token) {
      validateToken()
    } else {
      setError('Invalid access link')
      setLoading(false)
    }
  }, [token])

  const validateToken = async () => {
    if (!token) return

    try {
      // First check if token exists and hasn't been used
      const { data: participant, error: fetchError } = await supabase
        .from('participants')
        .select('id, name, room_id, token_used')
        .eq('access_token', token)
        .single()

      if (fetchError) {
        setError('Invalid or expired access link')
        setLoading(false)
        return
      }

      if (participant.token_used) {
        setError('This access link has already been used')
        setLoading(false)
        return
      }

      // Mark token as used
      const { error: updateError } = await supabase
        .from('participants')
        .update({ token_used: true })
        .eq('access_token', token)

      if (updateError) {
        setError('Failed to activate access link')
        setLoading(false)
        return
      }

      // Set participant session
      setParticipant(participant.id, participant.room_id, participant.name, token)

      // Redirect to room
      navigate('/room')

    } catch (error) {
      console.error('Error validating token:', error)
      setError('An unexpected error occurred')
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Activating your access...</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-destructive">Access Error</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Please contact the person who shared this link for assistance.
            </p>
            <button 
              onClick={() => navigate('/')}
              className="text-primary hover:underline"
            >
              Return to Home
            </button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return null
} 