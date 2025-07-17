import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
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
    console.log('IndexedDB cache cleanup completed')
  } catch (error) {
    console.error('IndexedDB initialization error:', error)
  }
}

// Initialize storage and render app
initializeStorage().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </StrictMode>,
  )
})

// Register minimal service worker for PWA installation only
// This service worker does not handle caching or offline functionality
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
      () => {
        console.log('Minimal PWA service worker registered')

        // Listen for messages from service worker
        navigator.serviceWorker.addEventListener('message', (event) => {
          if (event.data && event.data.type === 'resume') {
            // Dispatch resume event for the PWA state hook
            document.dispatchEvent(new Event('resume'))
          }
        })
      },
      (err) => {
        console.error('Service worker registration failed:', err)
      }
    )
  })
}
