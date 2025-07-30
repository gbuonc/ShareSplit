import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import './splash-screen.css'
import App from './App.tsx'
import { clearExpiredCache } from '@/lib/storage'
import '@/i18n/config' // Import i18n configuration

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 10, // 10 minutes
    },
  },
})

// Initialize IndexedDB cache cleanup
const initializeStorage = async () => {
  try {
    // Clean up expired cache entries on app startup
    await clearExpiredCache()
  } catch (error) {
    console.error('IndexedDB initialization error:', error)
  }
}

// Create and show splash screen
const createSplashScreen = () => {
  const splash = document.createElement('div')
  splash.className = 'splash-screen'
  splash.innerHTML = `
    <img src="/icons/web/icon-192.png" alt="ShareSplit" class="splash-icon" />
    <div class="splash-title">ShareSplit</div>
    <div class="splash-subtitle">Effortless shared expenses</div>
  `
  document.body.appendChild(splash)
  return splash
}

// Hide splash screen
const hideSplashScreen = (splash: HTMLElement) => {
  splash.classList.add('fade-out')
  setTimeout(() => {
    splash.classList.add('hidden')
    splash.remove()
  }, 300)
}

// Initialize storage and render app
const initializeApp = async () => {
  // Show splash screen
  const splash = createSplashScreen()
  
  try {
    // Initialize storage
    await initializeStorage()
    
    // Small delay to show splash screen
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    // Render app
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </StrictMode>,
    )
    
    // Hide splash screen after app is rendered
    setTimeout(() => hideSplashScreen(splash), 500)
  } catch (error) {
    console.error('App initialization error:', error)
    hideSplashScreen(splash)
  }
}

// Start app initialization
initializeApp()

// Register service worker for PWA functionality
if (
  'serviceWorker' in navigator && 
  (
    // Only register in production
    import.meta.env.PROD ||
    // Or if using a secure context (https or localhost)
    window.isSecureContext
  )
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(
      (registration) => {
        console.log('Service Worker registered successfully:', registration)
        
        // Listen for messages from service worker
        navigator.serviceWorker.addEventListener('message', (event) => {
          if (event.data && event.data.type === 'resume') {
            // Dispatch resume event for the PWA state hook
            document.dispatchEvent(new Event('resume'))
          }
        })
        
        // Handle updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                // New service worker available
                console.log('New service worker available')
              }
            })
          }
        })
      },
      (err) => {
        console.error('Service worker registration failed:', err)
      }
    )
  })
}
