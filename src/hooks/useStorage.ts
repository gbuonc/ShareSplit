import { useState, useEffect, useCallback } from 'react'
import { 
  saveUserPreferences, 
  loadUserPreferences, 
  setCacheEntry, 
  getCacheEntry, 
  getStorageStats 
} from '@/lib/storage'

interface UserPreferences {
  id: string
  theme?: 'light' | 'dark' | 'system'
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

// Hook for generic cache operations
export function useCache() {
  const setCache = useCallback(async <T extends string | number | boolean | null | T[] | { [key: string]: T }>(
    key: string, 
    data: T, 
    ttl?: number
  ) => {
    try {
      await setCacheEntry(key, data, ttl)
    } catch (error) {
      console.error('Error setting cache:', error)
    }
  }, [])

  const getCache = useCallback(async <T extends string | number | boolean | null | T[] | { [key: string]: T }>(
    key: string
  ): Promise<T | null> => {
    try {
      return await getCacheEntry<T>(key)
    } catch (error) {
      console.error('Error getting cache:', error)
      return null
    }
  }, [])

  return {
    setCache,
    getCache
  }
}

// Hook for storage statistics
export function useStorageStats() {
  const [stats, setStats] = useState({
    sessions: 0,
    rooms: 0,
    preferences: 0,
    cache: 0
  })
  const [loading, setLoading] = useState(true)

  const refreshStats = useCallback(async () => {
    try {
      setLoading(true)
      const newStats = await getStorageStats()
      setStats(newStats)
    } catch (error) {
      console.error('Error getting storage stats:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshStats()
  }, [refreshStats])

  return {
    stats,
    loading,
    refreshStats
  }
} 