import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Download, Smartphone } from 'lucide-react'

interface InstallButtonProps {
  className?: string
  variant?: 'default' | 'outline' | 'secondary' | 'ghost'
  size?: 'default' | 'sm' | 'lg'
}

export function InstallButton({ className, variant = 'outline', size = 'default' }: InstallButtonProps) {
  const [canInstall, setCanInstall] = useState(false)
  const [isInstalled, setIsInstalled] = useState(false)

  useEffect(() => {
    // Check if app is already installed
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
    const isInWebAppiOS = 'standalone' in window.navigator && (window.navigator as { standalone?: boolean }).standalone === true
    setIsInstalled(isStandalone || isInWebAppiOS)

    // Listen for the beforeinstallprompt event
    const handleBeforeInstallPrompt = () => {
      setCanInstall(true)
    }

    // Listen for the appinstalled event
    const handleAppInstalled = () => {
      setCanInstall(false)
      setIsInstalled(true)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  const handleInstallClick = () => {
    if (window.showInstallPrompt) {
      window.showInstallPrompt()
    }
  }

  // Don't show button if already installed or can't install
  if (isInstalled || !canInstall) {
    return null
  }

  return (
    <Button
      onClick={handleInstallClick}
      variant={variant}
      size={size}
      className={className}
    >
      <Download className="mr-2 h-4 w-4" />
      Install App
    </Button>
  )
}

// iOS-specific install instructions component
export function IOSInstallInstructions() {
  const [showInstructions, setShowInstructions] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [isInstalled, setIsInstalled] = useState(false)

  useEffect(() => {
    // Detect if device is iOS
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    setIsIOS(iOS)

    // Check if app is installed on iOS
    const isInWebAppiOS = 'standalone' in window.navigator && (window.navigator as { standalone?: boolean }).standalone === true
    setIsInstalled(isInWebAppiOS)

    // Show instructions on iOS if not installed
    if (iOS && !isInWebAppiOS) {
      setShowInstructions(true)
    }
  }, [])

  if (!isIOS || isInstalled || !showInstructions) {
    return null
  }

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 m-4">
      <div className="flex items-start space-x-3">
        <Smartphone className="h-5 w-5 text-blue-600 mt-0.5" />
        <div className="flex-1">
          <h3 className="text-sm font-medium text-blue-900">
                                Install LinkEase on your iPhone
          </h3>
          <div className="mt-2 text-sm text-blue-700">
            <ol className="list-decimal list-inside space-y-1">
              <li>Tap the <strong>Share</strong> button in Safari</li>
              <li>Scroll down and tap <strong>"Add to Home Screen"</strong></li>
              <li>Tap <strong>"Add"</strong> to install the app</li>
            </ol>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 text-blue-600 hover:text-blue-800 p-0"
            onClick={() => setShowInstructions(false)}
          >
            Dismiss
          </Button>
        </div>
      </div>
    </div>
  )
} 