import { useState, useEffect, useCallback } from 'react'
import { 
  saveUserPreferences, 
  loadUserPreferences, 
} from '@/lib/storage'

interface UserPreferences {
  id: string
  theme?: 'light' | 'dark'
  notifications?: boolean
  autoSave?: boolean
  language?: string
  lastUpdated: string
}

// Hook for user preferences
export function useUserPreferences() {
  const [preferences, setPreferences] = useState<UserPreferences | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadPrefs = async () => {
      try {
        const prefs = await loadUserPreferences()
        setPreferences(prefs)
      } catch (error) {
        console.error('Error loading preferences:', error)
      } finally {
        setLoading(false)
      }
    }

    loadPrefs()
  }, [])

  const updatePreferences = useCallback(async (updates: Partial<UserPreferences>) => {
    try {
      await saveUserPreferences(updates)
      const updatedPrefs = await loadUserPreferences()
      setPreferences(updatedPrefs)
    } catch (error) {
      console.error('Error updating preferences:', error)
    }
  }, [])

  return {
    preferences,
    loading,
    updatePreferences
  }
}