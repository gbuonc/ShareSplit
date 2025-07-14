import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { InstallButton } from '@/components/ui/install-button'
import { isPWA } from '@/lib/utils'

interface PWAInstallPageProps {
  onContinue: () => void;
}

export default function PWAInstallPage({ onContinue }: PWAInstallPageProps) {
  const [isInstalled, setIsInstalled] = useState(isPWA())

  useEffect(() => {
    // Check if app is installed as PWA
    const checkInstallation = () => {
      setIsInstalled(isPWA())
    }

    // Check on visibility change (user might have installed and returned)
    document.addEventListener('visibilitychange', checkInstallation)
    // Check when window gains focus
    window.addEventListener('focus', checkInstallation)

    return () => {
      document.removeEventListener('visibilitychange', checkInstallation)
      window.removeEventListener('focus', checkInstallation)
    }
  }, [])

  // If app is installed, continue to the main flow
  useEffect(() => {
    if (isInstalled) {
      onContinue()
    }
  }, [isInstalled, onContinue])

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle>Install ShareSplit</CardTitle>
          <CardDescription>
            For the best experience, please install ShareSplit as a standalone app
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="text-center">
            <InstallButton className="w-full" />
          </div>
          <div className="text-center">
            <button 
              onClick={onContinue}
              className="text-primary hover:underline text-sm"
            >
              Continue in browser
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
} 