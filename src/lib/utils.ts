import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

// Add type declarations at the top of the file
declare global {
  interface Navigator {
    standalone?: boolean;
  }
  
  interface BeforeInstallPromptEvent extends Event {
    readonly platforms: string[];
    readonly userChoice: Promise<{
      outcome: 'accepted' | 'dismissed';
      platform: string;
    }>;
    prompt(): Promise<void>;
  }

  interface Window {
    BeforeInstallPromptEvent?: BeforeInstallPromptEvent;
    MSStream?: boolean;
  }
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Check if the app is running as a PWA
 */
export function isPWA(): boolean {
  // Check if the app is running in standalone mode (PWA)
  if (window.matchMedia('(display-mode: standalone)').matches) {
    return true
  }
  // Check for iOS PWA
  if (window.navigator.standalone) {
    return true
  }
  return false
}

/**
 * Check if the app can be installed as a PWA
 */
export function canInstallPWA(): boolean {
  // Check if already installed
  if (isPWA()) {
    console.log('PWA Debug - App is already installed as PWA')
    return false
  }

  // Check for iOS Safari
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream
  const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent)
  const isStandalone = window.navigator.standalone === false
  const isMobile = /Mobile/.test(navigator.userAgent)

  // Check for Android Chrome
  const isAndroid = /Android/.test(navigator.userAgent)
  const isChrome = /Chrome/.test(navigator.userAgent)
  
  console.log('PWA Debug - Device detection:', {
    isIOS,
    isSafari,
    isStandalone,
    isMobile,
    isAndroid,
    isChrome,
    hasBeforeInstallPrompt: 'BeforeInstallPromptEvent' in window
  })

  // iOS Safari
  if (isIOS && isSafari && isStandalone && isMobile) {
    console.log('PWA Debug - iOS Safari detected, can install')
    return true
  }

  // Android Chrome
  if (isAndroid && isChrome && 'BeforeInstallPromptEvent' in window) {
    console.log('PWA Debug - Android Chrome detected, can install')
    return true
  }

  // Other browsers that support PWA installation
  const canInstall = 'BeforeInstallPromptEvent' in window
  console.log('PWA Debug - Other browser PWA support:', canInstall)
  return canInstall
}

/**
 * Checks if the current window is the PWA window
 */
export function isPWAWindow(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || 
         window.navigator.standalone === true
}

/**
 * Handles navigation consistently across PWA and browser contexts
 * @param url The URL to navigate to
 * @param navigate Optional react-router navigate function
 */
export function handleNavigation(url: string, navigate?: (path: string) => void): void {
  // Ensure the URL starts with a forward slash
  const normalizedUrl = url.startsWith('/') ? url : `/${url}`
  
  if (isPWA()) {
    // In PWA context, use window.location to ensure we stay in the PWA
    // Use the full URL to prevent any relative path issues
    const baseUrl = window.location.origin
    const fullUrl = `${baseUrl}${normalizedUrl}`
    window.location.assign(fullUrl)
  } else if (navigate) {
    // In browser context with react-router available, use it
    navigate(normalizedUrl)
  } else {
    // Fallback to regular navigation
    window.location.assign(normalizedUrl)
  }
}
