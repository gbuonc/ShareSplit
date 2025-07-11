import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useValidateToken } from '@/hooks/useParticipantData'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import PWAInstallPage from '@/components/ui/pwa-install-page'
import { isPWA, canInstallPWA, handleNavigation } from '@/lib/utils'

export default function ParticipantAccess() {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const [showWelcome, setShowWelcome] = useState(false)
  const [showInstallPrompt, setShowInstallPrompt] = useState(false)

  const { 
    data: tokenData, 
    isLoading, 
    error: queryError 
  } = useValidateToken(token)

  useEffect(() => {
    if (!token) {
      return
    }

    if (tokenData) {
      if (tokenData.token_used) {
        // Token already used, don't show welcome
        return
      } else {
        // Check if we need to show the install prompt
        if (!isPWA() && canInstallPWA()) {
          setShowInstallPrompt(true)
        } else {
          // Valid token, show welcome page
          setShowWelcome(true)
        }
      }
    }
  }, [token, tokenData])

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Validating your access...</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Error states
  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-destructive">Invalid Link</CardTitle>
            <CardDescription>This access link is not valid</CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Please contact the person who shared this link for assistance.
            </p>
            <Button 
              variant="link"
              onClick={() => handleNavigation('/rooms', navigate)}
            >
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (queryError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-destructive">Access Error</CardTitle>
            <CardDescription>
              {queryError.message || 'Failed to validate access link'}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Please contact the person who shared this link for assistance.
            </p>
            <Button 
              variant="link"
              onClick={() => handleNavigation('/rooms', navigate)}
            >
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (tokenData?.token_used) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-destructive">Link Already Used</CardTitle>
            <CardDescription>This access link has already been used</CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Access links can only be used once for security. Please contact the person who shared this link for a new one.
            </p>
            <Button 
              variant="link"
              onClick={() => handleNavigation('/rooms', navigate)}
            >
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Show install prompt if needed
  if (showInstallPrompt) {
    return (
      <PWAInstallPage 
        onContinue={() => {
          setShowInstallPrompt(false)
          setShowWelcome(true)
        }} 
      />
    )
  }

  // Show welcome page if token is valid and not used
  if (showWelcome && tokenData && !tokenData.token_used) {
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