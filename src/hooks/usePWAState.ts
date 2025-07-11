import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { isPWA } from '@/lib/utils'
import { loadPageState, savePageState, clearPageState } from '@/lib/storage'

export function usePWAState(data?: Record<string, unknown>) {
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isPWA()) return

    // Save current page state
    savePageState(location.pathname, data)

    // Handle page visibility changes
    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible') {
        const savedState = await loadPageState()
        if (savedState && savedState.path !== location.pathname) {
          navigate(savedState.path)
        }
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    // Handle page show (when app regains focus)
    const handlePageShow = async () => {
      const savedState = await loadPageState()
      if (savedState && savedState.path !== location.pathname) {
        navigate(savedState.path)
      }
    }

    window.addEventListener('pageshow', handlePageShow)

    // Cleanup
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pageshow', handlePageShow)
    }
  }, [location.pathname, navigate, data])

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