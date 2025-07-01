import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { useValidateSessionTransfer } from '@/hooks/useParticipantData'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

import { Smartphone, ArrowRight, ExternalLink, Copy, Check } from 'lucide-react'

export function PWASessionBridge() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { participantId, setParticipant } = useParticipant()
  const [isStandalone, setIsStandalone] = useState(false)
  const [showTransferPrompt, setShowTransferPrompt] = useState(false)

  // Check if we're in PWA mode
  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches
    const isInWebAppiOS = 'standalone' in window.navigator && (window.navigator as { standalone?: boolean }).standalone === true
    setIsStandalone(standalone || isInWebAppiOS)

    // Show transfer prompt if we're in PWA and no participant session
    if ((standalone || isInWebAppiOS) && !participantId) {
      setShowTransferPrompt(true)
    }
  }, [participantId])

  // Check for session transfer token in URL
  const transferToken = searchParams.get('transfer')
  const { data: sessionTransferData, isLoading, error } = useValidateSessionTransfer(transferToken || undefined)

  // Auto-transfer session if valid transfer token is found
  useEffect(() => {
    if (sessionTransferData && !participantId) {
      setParticipant(
        sessionTransferData.participant_id,
        sessionTransferData.room_id,
        sessionTransferData.participant_name,
        sessionTransferData.access_token
      )
      
      // Clean up transfer token from localStorage
      localStorage.removeItem(`splitex_transfer_${sessionTransferData.transfer_token}`)
      
      // Navigate to room and remove transfer token from URL
      navigate('/room', { replace: true })
    }
  }, [sessionTransferData, participantId, setParticipant, navigate])



  // Loading state for session transfer
  if (isLoading && transferToken) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Transferring your session...</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Error state for session transfer
  if (error && transferToken) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-destructive">Transfer Failed</CardTitle>
            <CardDescription>
              {error.message || 'Failed to transfer session'}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-sm text-muted-foreground mb-4">
              The session transfer may have expired or is invalid.
            </p>
            <Button 
              onClick={() => navigate('/', { replace: true })}
              variant="outline"
            >
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Show transfer prompt if in PWA without session
  if (showTransferPrompt && isStandalone && !participantId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Smartphone className="h-6 w-6 text-primary" />
            </div>
            <CardTitle>Welcome to SplitEx!</CardTitle>
            <CardDescription>
              You're using the installed app. Let's get you connected.
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-6">
            <div className="border rounded-lg p-4 bg-blue-50 border-blue-200">
              <div className="flex items-start space-x-2">
                <Smartphone className="h-4 w-4 text-blue-600 mt-0.5" />
                <div className="text-sm">
                  <strong>You're in the PWA!</strong> To access your room, you'll need to transfer your session from the browser.
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-sm font-medium">Two ways to get started:</h4>
              
              <div className="space-y-3">
                <div className="border rounded-lg p-3">
                  <h5 className="font-medium text-sm mb-2">Option 1: Use your access link</h5>
                  <p className="text-sm text-muted-foreground mb-3">
                    If you have an access link from the room admin, click it and choose "Open in SplitEx" when prompted.
                  </p>
                </div>

                <div className="border rounded-lg p-3">
                  <h5 className="font-medium text-sm mb-2">Option 2: Already logged in browser?</h5>
                  <p className="text-sm text-muted-foreground mb-3">
                    Open your browser, go to your SplitEx room, and look for the "Transfer to App" button.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.open(window.location.origin, '_blank')}
                    className="w-full"
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Open Browser Version
                  </Button>
                </div>
              </div>
            </div>

            <Button 
              onClick={() => setShowTransferPrompt(false)}
              variant="ghost"
              className="w-full"
            >
              I'll do this later
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Don't render anything if not needed
  return null
}

interface TransferToPWAButtonProps {
  accessToken: string
  className?: string
}

export function TransferToPWAButton({ accessToken, className }: TransferToPWAButtonProps) {
  const [isTransferring, setIsTransferring] = useState(false)
  const [transferUrl, setTransferUrl] = useState<string>('')
  const [copied, setCopied] = useState(false)

  const createTransferUrl = async () => {
    setIsTransferring(true)
    try {
      // Create session transfer data
      const transferToken = crypto.randomUUID()
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString()
      
      // Store session data temporarily in localStorage
      const sessionData = {
        transfer_token: transferToken,
        access_token: accessToken,
        expires_at: expiresAt
      }
      
      localStorage.setItem(`splitex_transfer_${transferToken}`, JSON.stringify(sessionData))
      
      const url = `${window.location.origin}/?transfer=${transferToken}`
      setTransferUrl(url)
    } catch (error) {
      console.error('Failed to create transfer URL:', error)
    } finally {
      setIsTransferring(false)
    }
  }

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(transferUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy URL:', err)
    }
  }

  return (
    <div className={className}>
      {!transferUrl ? (
        <Button 
          onClick={createTransferUrl}
          disabled={isTransferring}
          variant="outline"
          size="sm"
        >
          <Smartphone className="mr-2 h-4 w-4" />
          {isTransferring ? 'Creating...' : 'Transfer to App'}
        </Button>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Transfer URL created! Copy and open in your installed app:</p>
          <div className="flex gap-2">
            <Button
              onClick={copyUrl}
              variant="outline"
              size="sm"
              className="flex-1"
            >
              {copied ? (
                <>
                  <Check className="mr-2 h-4 w-4" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="mr-2 h-4 w-4" />
                  Copy URL
                </>
              )}
            </Button>
            <Button
              onClick={() => window.open(transferUrl)}
              size="sm"
              variant="default"
            >
              <ArrowRight className="mr-2 h-4 w-4" />
              Open
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            This link expires in 10 minutes for security.
          </p>
        </div>
      )}
    </div>
  )
} 