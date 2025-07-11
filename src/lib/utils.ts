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
