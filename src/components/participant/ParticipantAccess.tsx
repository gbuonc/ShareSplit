import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useValidateTokenEnhanced } from '@/hooks/useParticipantData'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { handleNavigation } from '@/lib/utils'
import { useTranslation } from 'react-i18next'
import LoadingView from '../ui/loading-view'

export default function ParticipantAccess() {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const [showWelcome, setShowWelcome] = useState(false)
  const { t } = useTranslation()

  const { 
    data: tokenData, 
    isLoading, 
    error: queryError 
  } = useValidateTokenEnhanced(token)

  useEffect(() => {
    if (!token) {
      return
    }

    if (tokenData) {
      // Show welcome if token is valid (no longer check if used)
      setShowWelcome(true)
    }
  }, [token, tokenData])

  // Loading state
  if (isLoading) {
    return (
      <LoadingView />
    )
  }

  // Error states
  if (!token) {
    return (
      <div className="min-h-full flex items-center justify-center bg-background px-4">
        <Card className="text-center">
          <CardHeader className="text-center">
            <CardTitle className="text-destructive">{t('participant.invalidAccess.title')}</CardTitle>
            <CardDescription className="font-bold">{t('participant.invalidAccess.description')}</CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-muted-foreground mb-4">
              {t('participant.invalidAccess.contactAdmin')}
            </p>
            <Button 
              variant="outline"
              onClick={() => handleNavigation('/', navigate)}
            >
              {t('common.backToHome')}
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (queryError) {
    return (
      <div className="min-h-full flex items-center justify-center bg-background px-4">
        <Card className="text-center mt-4">
          <CardHeader className="text-center">
            <CardTitle className="text-destructive">{t('participant.errors.accessError')}</CardTitle>
            <CardDescription className="font-bold">
              {queryError.message || t('participant.errors.validateAccess')}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-muted-foreground mb-4">
              {t('participant.invalidAccess.contactAdmin')}
            </p>
            <Button 
              variant="outline"
              onClick={() => handleNavigation('/', navigate)}
            >
              {t('common.backToHome')}
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }



  // Show welcome page if token is valid
  if (showWelcome && tokenData) {
    // Construct URL with query parameters
    const welcomeParams = new URLSearchParams({
      token: token,
      participantId: tokenData.participant_id.toString(),
      roomId: tokenData.room_id.toString(),
      participantName: tokenData.participant_name,
      roomName: tokenData.room_name
    })

    // Navigate to welcome page with parameters
    handleNavigation(`/welcome?${welcomeParams.toString()}`, navigate)
    return null
  }

  return null
} 