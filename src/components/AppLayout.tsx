import { Outlet, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BottomNavigation } from '@/components/ui/bottom-navigation'
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerClose,
} from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Pointer, Share, SquarePlus, X  } from 'lucide-react'
import { canInstallPWA } from '@/lib/utils'
import type { BeforeInstallPromptEvent } from '@/types/pwa'
import { Card } from './ui/card'

export default function AppLayout() {
  const { t } = useTranslation()
  const location = useLocation()
  
  // Routes that should not show bottom navigation
  const hideBottomNav = [
    '/access',
    '/welcome'
  ]
  
  const shouldShowBottomNav = !hideBottomNav.some(path => 
    location.pathname.startsWith(path)
  )

  // PWA Installation state
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Detect device type
  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const isAndroid = /Android/.test(navigator.userAgent);

  const [hasDrawerBeenDismissed, setHasDrawerBeenDismissed] = useState(() => {
    return sessionStorage.getItem("pwa_drawer_dismissed") === "true";
  });

  // Show install prompt for iOS devices
  useEffect(() => {
    if (isIOS && canInstallPWA() && !hasDrawerBeenDismissed) {
      setShowInstallPrompt(true);
    }
  }, [isIOS, hasDrawerBeenDismissed]);

  // Handle PWA installation prompt
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      setDeferredPrompt(e);
      if (canInstallPWA() && !hasDrawerBeenDismissed) {
        setShowInstallPrompt(true);
      }
    };

    if (isAndroid || (!isIOS && !isAndroid)) {
      window.addEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt as EventListener
      );
    }

    return () => {
      if (isAndroid || (!isIOS && !isAndroid)) {
        window.removeEventListener(
          "beforeinstallprompt",
          handleBeforeInstallPrompt as EventListener
        );
      }
    };
  }, [isAndroid, isIOS, hasDrawerBeenDismissed]);

  // Show install drawer after delay
  useEffect(() => {
    if (showInstallPrompt && !hasDrawerBeenDismissed) {
      const timer = setTimeout(() => {
        setDrawerOpen(true);
      }, 500);
      return () => clearTimeout(timer);
    } else {
      setDrawerOpen(false);
    }
  }, [showInstallPrompt, hasDrawerBeenDismissed]);

  // Handle drawer close
  const handleDrawerClose = () => {
    setDrawerOpen(false);
    setHasDrawerBeenDismissed(true);
    sessionStorage.setItem("pwa_drawer_dismissed", "true");
  };

  // Handle PWA installation
  const handleInstall = async () => {
    if (!isIOS && deferredPrompt) {
      await deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === "accepted") {
        setShowInstallPrompt(false);
        setHasDrawerBeenDismissed(true);
        sessionStorage.setItem("pwa_drawer_dismissed", "true");
      }
      setDeferredPrompt(null);
    }
  };

  return (
    <div className="min-h-full flex flex-col overflow-hidden bg-background">
      <div className={`flex-1 overflow-y-auto pb-10  bg-background`}>
        <Outlet />
      </div>
      {shouldShowBottomNav && <BottomNavigation />}

      {/* PWA Install Drawer */}
      <Drawer open={drawerOpen} onOpenChange={handleDrawerClose}>
        <DrawerContent className="">
          <DrawerHeader className="relative">
            <DrawerTitle className="text-foreground">
            <div className="text-center">
              <div className="flex justify-center mb-6">
                <img 
                  src="/sharesplit.png" 
                  alt="ShareSplit" 
                  className="h-10 w-auto object-contain"
                />
              </div>
            </div>
              {t('pwa.install.title')}
              </DrawerTitle>
            <DrawerDescription>
              {t(`pwa.install.description.${isIOS ? 'ios' : 'other'}`)}
            </DrawerDescription>
            <DrawerClose className="absolute right-2 top-[-18px] text-foreground">
              <X className="h-4 w-4" />
              <span className="sr-only">{t('common.close')}</span>
            </DrawerClose>
          </DrawerHeader>
          <div className="p-4 space-y-4">
            {isIOS ? (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground text-center">
                  {t('pwa.install.iosInstructions.title')}
                </p>
                <div className="flex flex-row gap-4 text-sm text-muted-foreground text-center text-xs">
                  <div className="flex-1 flex flex-col items-center gap-2">
                    <Card className="flex items-center justify-center w-full bg-background">
                      <Share className="h-5 w-5"  strokeWidth={1}/>
                    </Card>
                    {t('pwa.install.iosInstructions.step1')}
                  </div>
                  <div className="flex-1 flex flex-col items-center gap-2">
                    
                    <Card className="flex items-center justify-center w-full bg-background">
                      <SquarePlus className="h-5 w-5" strokeWidth={1} absoluteStrokeWidth={true}/>
                    </Card>
                    {t('pwa.install.iosInstructions.step2')}
                  </div>
                  <div className="flex-1 flex flex-col items-center gap-2">
                  <Card className="flex items-center justify-center w-full bg-background">
                      <Pointer className="h-5 w-5"  strokeWidth={1}/>
                    </Card>
                    {t('pwa.install.iosInstructions.step3')}
                  </div>
                </div>
                <p className="text-sm text-muted-foreground/80 text-center">
                  {t('pwa.install.iosInstructions.note')}
                </p>
  
                
              </div>
            ) : (
              <Button className="w-full" onClick={handleInstall}>
                {t('pwa.install.installButton')}
              </Button>
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
} 