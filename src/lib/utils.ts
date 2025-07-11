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
  // Check if the browser supports PWA installation
  return !!window.BeforeInstallPromptEvent || 
    // iOS Safari
    (navigator.standalone === false && 
    /Safari/.test(navigator.userAgent) && 
    !/Chrome/.test(navigator.userAgent) &&
    /Mobile/.test(navigator.userAgent))
}

/**
 * Checks if the current window is the PWA window
 */
export function isPWAWindow(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || 
         // @ts-expect-error - iOS specific property not in standard navigator type
         window.navigator.standalone === true
}

/**
 * Handles navigation consistently across PWA and browser contexts
 * @param url The URL to navigate to
 * @param navigate Optional react-router navigate function
 */
export function handleNavigation(url: string, navigate?: (path: string) => void): void {
  if (isPWA()) {
    // In PWA context, use window.location to ensure we stay in the PWA
    window.location.href = url
  } else if (navigate) {
    // In browser context with react-router available, use it
    navigate(url)
  } else {
    // Fallback to regular navigation
    window.location.href = url
  }
}
