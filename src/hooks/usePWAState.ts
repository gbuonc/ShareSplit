import { useEffect, useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { isPWA } from '@/lib/utils'
import { loadPageState, savePageState, clearPageState } from '@/lib/storage'

export function usePWAState(data?: Record<string, unknown>) {
  const location = useLocation()
  const navigate = useNavigate()

  // Restore state handler
  const restoreState = useCallback(async () => {
    if (!isPWA()) return

    const savedState = await loadPageState()
    if (savedState && savedState.path !== location.pathname) {
      // Check if the saved state is not too old (30 minutes)
      const isStateValid = Date.now() - savedState.timestamp < 30 * 60 * 1000
      
      if (isStateValid) {
        // Restore the route and state
        navigate(savedState.path, { 
          replace: true, // Replace instead of push to avoid breaking back button
          state: savedState.data 
        })
      } else {
        // Clear expired state
        await clearPageState()
      }
    }
  }, [location.pathname, navigate])

  useEffect(() => {
    if (!isPWA()) return

    // Save current page state
    savePageState(location.pathname, data)

    // Handle page visibility changes (app going to background/foreground)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        restoreState()
      }
    }

    // Handle page show (when app regains focus)
    const handlePageShow = () => {
      restoreState()
    }

    // Handle focus (additional trigger for iOS)
    const handleFocus = () => {
      restoreState()
    }

    // Handle resume event (iOS PWA specific)
    const handleResume = () => {
      restoreState()
    }

    // Register all event listeners
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pageshow', handlePageShow)
    window.addEventListener('focus', handleFocus)
    // Custom resume event that can be dispatched from iOS
    document.addEventListener('resume', handleResume)

    // Cleanup
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pageshow', handlePageShow)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('resume', handleResume)
    }
  }, [location.pathname, data, restoreState])

  // Cleanup state when leaving PWA
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (isPWA()) {
        clearPageState()
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [])
} 