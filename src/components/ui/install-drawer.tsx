import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Download, Smartphone, X } from 'lucide-react'

interface InstallDrawerProps {
  /** Delay in milliseconds before showing the drawer (default: 3000) */
  delay?: number
  /** Whether to show the drawer only once per session */
  showOncePerSession?: boolean
}

export function InstallDrawer({ delay = 3000, showOncePerSession = true }: InstallDrawerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [canInstall, setCanInstall] = useState(false)
  const [isInstalled, setIsInstalled] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [hasShownThisSession, setHasShownThisSession] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    // Check if already shown this session
    if (showOncePerSession && sessionStorage.getItem('install-drawer-shown')) {
      setHasShownThisSession(true)
      return
    }

    // Check if app is already installed
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
    const isInWebAppiOS = 'standalone' in window.navigator && (window.navigator as { standalone?: boolean }).standalone === true
    setIsInstalled(isStandalone || isInWebAppiOS)

    // Detect if device is iOS
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    setIsIOS(iOS)

    // Listen for the beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      // Prevent the mini-infobar from appearing on mobile
      e.preventDefault()
      // Store the event for later use
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setCanInstall(true)
    }

    // Listen for the appinstalled event
    const handleAppInstalled = () => {
      setCanInstall(false)
      setIsInstalled(true)
      setIsOpen(false)
      setDeferredPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    // Show drawer after delay if conditions are met
    const timer = setTimeout(() => {
      if (!isInstalled && !hasShownThisSession && (canInstall || iOS)) {
        setIsOpen(true)
        if (showOncePerSession) {
          sessionStorage.setItem('install-drawer-shown', 'true')
          setHasShownThisSession(true)
        }
      }
    }, delay)

    return () => {
      clearTimeout(timer)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [delay, showOncePerSession, hasShownThisSession, isInstalled, canInstall, isIOS])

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
      setIsOpen(false)
    } catch (err) {
      console.error('Error during installation:', err)
    }
  }

  const handleDismiss = () => {
    setIsOpen(false)
  }

  // Don't render if already installed or conditions not met
  if (isInstalled || hasShownThisSession || (!canInstall && !isIOS)) {
    return null
  }

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent side="bottom" className="h-auto">
        <SheetHeader className="text-center">
          <SheetTitle className="flex items-center justify-center gap-2">
            <Smartphone className="h-5 w-5 text-primary" />
            Install ShareSplit
          </SheetTitle>
          <SheetDescription>
            Install the app for a better experience with offline access and quick launch from your home screen.
          </SheetDescription>
        </SheetHeader>
        
        <div className="p-4 space-y-4">
          {/* Android/Desktop Install Button */}
          {canInstall && !isIOS && (
            <Button 
              onClick={handleInstallClick}
              className="w-full"
              size="lg"
            >
              <Download className="mr-2 h-5 w-5" />
              Install App
            </Button>
          )}

          {/* iOS Instructions */}
          {isIOS && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="space-y-3">
                <h4 className="font-medium text-blue-900 text-sm">
                  Install on iPhone/iPad:
                </h4>
                <ol className="list-decimal list-inside space-y-2 text-sm text-blue-800">
                  <li>Tap the <strong>Share</strong> button <span className="inline-block w-4 h-4 bg-blue-600 rounded text-white text-xs text-center leading-4">↑</span> in Safari</li>
                  <li>Scroll down and tap <strong>"Add to Home Screen"</strong></li>
                  <li>Tap <strong>"Add"</strong> to install the app</li>
                </ol>
              </div>
            </div>
          )}

          {/* Benefits */}
          <div className="text-sm text-muted-foreground space-y-2">
            <h4 className="font-medium text-foreground">Benefits of installing:</h4>
            <ul className="list-disc list-inside space-y-1">
              <li>Faster loading and better performance</li>
              <li>Works offline for viewing existing data</li>
              <li>Quick access from your home screen</li>
              <li>Full-screen experience without browser UI</li>
            </ul>
          </div>

          {/* Dismiss Button */}
          <div className="flex justify-center pt-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleDismiss}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="mr-2 h-4 w-4" />
              Maybe later
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
} 