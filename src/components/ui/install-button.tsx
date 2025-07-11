import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Download, Share } from 'lucide-react'

interface InstallButtonProps {
  className?: string;
}

export function InstallButton({ className }: InstallButtonProps) {
  const [canInstall, setCanInstall] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isDevelopment] = useState(!import.meta.env.PROD)

  useEffect(() => {
    // Check if it's iOS
    setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream)

    // Listen for the beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      // Prevent the mini-infobar from appearing on mobile
      e.preventDefault()
      console.log('Install prompt captured')
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setCanInstall(true)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)

    // Listen for successful installation
    const handleAppInstalled = () => {
      console.log('App was installed')
      setCanInstall(false)
      setDeferredPrompt(null)
    }

    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      console.log('No install prompt available')
      return
    }

    try {
      // Show the install prompt
      await deferredPrompt.prompt()
      
      // Wait for the user to respond to the prompt
      const choiceResult = await deferredPrompt.userChoice
      
      if (choiceResult.outcome === 'accepted') {
        console.log('User accepted the install prompt')
      } else {
        console.log('User dismissed the install prompt')
      }
      
      // Clear the prompt
      setDeferredPrompt(null)
    } catch (err) {
      console.error('Error during installation:', err)
    }
  }

  // In development, show a message about PWA being available in production
  if (isDevelopment) {
    return (
      <Card className={className}>
        <CardContent className="p-4">
          <p className="text-sm text-muted-foreground">
            PWA installation is only available in production build.
            {window.isSecureContext ? '' : ' Please use HTTPS or localhost for testing PWA features.'}
          </p>
        </CardContent>
      </Card>
    )
  }

  if (isIOS) {
    return (
      <Card className={className}>
        <CardContent className="p-4">
          <h3 className="font-semibold mb-2">Install on iOS</h3>
          <ol className="list-decimal list-inside space-y-2">
            <li>Tap the Share button <Share className="inline w-4 h-4" /></li>
            <li>Scroll down and tap "Add to Home Screen"</li>
            <li>Tap "Add" to confirm</li>
          </ol>
        </CardContent>
      </Card>
    )
  }

  return (
    <Button
      onClick={handleInstallClick}
      disabled={!canInstall}
      className={className}
      variant="default"
    >
      <Download className="mr-2 h-4 w-4" />
      {canInstall ? 'Install App' : 'Installation not available'}
    </Button>
  )
} 