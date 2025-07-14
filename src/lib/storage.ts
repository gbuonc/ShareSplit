import type { AccessedRoom } from '@/types/participant'

const DB_NAME = 'ShareSplitDB'
const DB_VERSION = 3 // Increment version to add new stores
const STORES = {
  SESSION: 'participantSession',
  ROOMS: 'accessedRooms',
  PREFERENCES: 'userPreferences',
  CACHE: 'offlineCache',
  PAGE_STATE: 'pageState'  // New store for page state
}

interface ParticipantSession {
  participantId: number
  roomId: number
  participantName: string
  accessToken: string
}

interface UserPreferences {
  id: string
  theme?: 'light' | 'dark' | 'system'
  notifications?: boolean
  autoSave?: boolean
  language?: string
  lastUpdated: string
}

// Define serializable JSON value types
type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

interface CacheEntry<T = JsonValue> {
  key: string
  data: T
  expiry: number
  lastUpdated: string
}

interface PageState {
  id: string
  path: string
  timestamp: number
  data?: Record<string, unknown>
}

// Initialize IndexedDB with enhanced schema
const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    
    request.onerror = () => {
      console.error('IndexedDB error:', request.error)
      reject(request.error)
    }
    
    request.onsuccess = () => resolve(request.result)
    
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      
      // Create session store
      if (!db.objectStoreNames.contains(STORES.SESSION)) {
        db.createObjectStore(STORES.SESSION, { keyPath: 'id' })
      }
      
      // Create rooms store  
      if (!db.objectStoreNames.contains(STORES.ROOMS)) {
        db.createObjectStore(STORES.ROOMS, { keyPath: 'roomId' })
      }

      // Create preferences store
      if (!db.objectStoreNames.contains(STORES.PREFERENCES)) {
        db.createObjectStore(STORES.PREFERENCES, { keyPath: 'id' })
      }

      // Create cache store
      if (!db.objectStoreNames.contains(STORES.CACHE)) {
        const cacheStore = db.createObjectStore(STORES.CACHE, { keyPath: 'key' })
        // Add index for expiry to enable cleanup of expired entries
        cacheStore.createIndex('expiry', 'expiry', { unique: false })
      }

      // Create page state store
      if (!db.objectStoreNames.contains(STORES.PAGE_STATE)) {
        db.createObjectStore(STORES.PAGE_STATE, { keyPath: 'id' })
      }
    }
  })
}

// Enhanced transaction helper with better error handling
const withTransaction = async <T>(
  storeNames: string | string[],
  mode: IDBTransactionMode,
  operation: (stores: IDBObjectStore | IDBObjectStore[]) => Promise<T>
): Promise<T> => {
  try {
    const db = await initDB()
    const transaction = db.transaction(storeNames, mode)
    
    const stores = Array.isArray(storeNames) 
      ? storeNames.map(name => transaction.objectStore(name))
      : transaction.objectStore(storeNames)
    
    const result = await operation(stores)
    
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve(result)
      transaction.onerror = () => reject(transaction.error)
    })
  } catch (error) {
    console.error('Transaction error:', error)
    throw error
  }
}

// Session storage functions (existing, enhanced)
export const saveSession = async (session: ParticipantSession): Promise<void> => {
  await withTransaction(STORES.SESSION, 'readwrite', async (store) => {
    const objectStore = store as IDBObjectStore
    await new Promise<void>((resolve, reject) => {
      const request = objectStore.put({ ...session, id: 'current' })
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  })
}

export const loadSession = async (): Promise<ParticipantSession | null> => {
  try {
    return await withTransaction(STORES.SESSION, 'readonly', async (store) => {
      const objectStore = store as IDBObjectStore
      return new Promise<ParticipantSession | null>((resolve, reject) => {
        const request = objectStore.get('current')
        request.onsuccess = () => {
          const result = request.result
          if (result) {
            resolve({
              participantId: result.participantId,
              roomId: result.roomId,
              participantName: result.participantName,
              accessToken: result.accessToken
            })
          } else {
            resolve(null)
          }
        }
        request.onerror = () => reject(request.error)
      })
    })
  } catch (error) {
    console.error('Error loading session:', error)
    return null
  }
}

export const clearSession = async (): Promise<void> => {
  await withTransaction(STORES.SESSION, 'readwrite', async (store) => {
    const objectStore = store as IDBObjectStore
    await new Promise<void>((resolve, reject) => {
      const request = objectStore.delete('current')
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  })
}

// Accessed rooms storage functions (existing, enhanced)
export const saveAccessedRooms = async (rooms: AccessedRoom[]): Promise<void> => {
  await withTransaction(STORES.ROOMS, 'readwrite', async (store) => {
    const objectStore = store as IDBObjectStore
    
    // Clear existing rooms
    await new Promise<void>((resolve, reject) => {
      const clearRequest = objectStore.clear()
      clearRequest.onsuccess = () => resolve()
      clearRequest.onerror = () => reject(clearRequest.error)
    })
    
    // Add new rooms
    for (const room of rooms) {
      await new Promise<void>((resolve, reject) => {
        const request = objectStore.put(room)
        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error)
      })
    }
  })
}

export const loadAccessedRooms = async (): Promise<AccessedRoom[]> => {
  try {
    return await withTransaction(STORES.ROOMS, 'readonly', async (store) => {
      const objectStore = store as IDBObjectStore
      return new Promise<AccessedRoom[]>((resolve, reject) => {
        const request = objectStore.getAll()
        request.onsuccess = () => {
          const rooms = request.result || []
          // Sort by accessedAt date (most recent first)
          rooms.sort((a, b) => new Date(b.accessedAt).getTime() - new Date(a.accessedAt).getTime())
          resolve(rooms)
        }
        request.onerror = () => reject(request.error)
      })
    })
  } catch (error) {
    console.error('Error loading accessed rooms:', error)
    return []
  }
}

export const addAccessedRoom = async (room: AccessedRoom): Promise<void> => {
  const rooms = await loadAccessedRooms()
  
  // Remove existing entry for this room if it exists
  const filteredRooms = rooms.filter(r => r.roomId !== room.roomId)
  
  // Add new room at the beginning
  const updatedRooms = [room, ...filteredRooms]
  
  await saveAccessedRooms(updatedRooms)
}

// NEW: User preferences storage
export const saveUserPreferences = async (preferences: Partial<UserPreferences>): Promise<void> => {
  const currentPrefs = await loadUserPreferences()
  const updatedPrefs: UserPreferences = {
    ...currentPrefs,
    ...preferences,
    id: 'default',
    lastUpdated: new Date().toISOString()
  }

  await withTransaction(STORES.PREFERENCES, 'readwrite', async (store) => {
    const objectStore = store as IDBObjectStore
    await new Promise<void>((resolve, reject) => {
      const request = objectStore.put(updatedPrefs)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  })
}

export const loadUserPreferences = async (): Promise<UserPreferences> => {
  try {
    return await withTransaction(STORES.PREFERENCES, 'readonly', async (store) => {
      const objectStore = store as IDBObjectStore
      return new Promise<UserPreferences>((resolve, reject) => {
        const request = objectStore.get('default')
        request.onsuccess = () => {
          const result = request.result
          if (result) {
            resolve(result)
          } else {
            // Return default preferences
            resolve({
              id: 'default',
              theme: 'system',
              notifications: true,
              autoSave: true,
              language: 'en',
              lastUpdated: new Date().toISOString()
            })
          }
        }
        request.onerror = () => reject(request.error)
      })
    })
  } catch (error) {
    console.error('Error loading user preferences:', error)
    // Return default preferences on error
    return {
      id: 'default',
      theme: 'system',
      notifications: true,
      autoSave: true,
      language: 'en',
      lastUpdated: new Date().toISOString()
    }
  }
}

// NEW: Generic cache storage for offline data
export const setCacheEntry = async <T extends JsonValue>(key: string, data: T, ttl: number = 3600000): Promise<void> => {
  const entry: CacheEntry<T> = {
    key,
    data,
    expiry: Date.now() + ttl, // TTL in milliseconds
    lastUpdated: new Date().toISOString()
  }

  await withTransaction(STORES.CACHE, 'readwrite', async (store) => {
    const objectStore = store as IDBObjectStore
    await new Promise<void>((resolve, reject) => {
      const request = objectStore.put(entry)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  })
}

export const getCacheEntry = async <T extends JsonValue = JsonValue>(key: string): Promise<T | null> => {
  try {
    return await withTransaction(STORES.CACHE, 'readonly', async (store) => {
      const objectStore = store as IDBObjectStore
      return new Promise<T | null>((resolve, reject) => {
        const request = objectStore.get(key)
        request.onsuccess = () => {
          const result = request.result
          if (result && result.expiry > Date.now()) {
            resolve(result.data)
          } else {
            // Entry expired or doesn't exist
            resolve(null)
          }
        }
        request.onerror = () => reject(request.error)
      })
    })
  } catch (error) {
    console.error('Error getting cache entry:', error)
    return null
  }
}

export const clearExpiredCache = async (): Promise<void> => {
  try {
    await withTransaction(STORES.CACHE, 'readwrite', async (store) => {
      const objectStore = store as IDBObjectStore
      const index = objectStore.index('expiry')
      const now = Date.now()
      
      return new Promise<void>((resolve, reject) => {
        // Get all entries with expiry less than now
        const request = index.openCursor(IDBKeyRange.upperBound(now))
        
        request.onsuccess = (event) => {
          const cursor = (event.target as IDBRequest).result
          if (cursor) {
            cursor.delete() // Delete expired entry
            cursor.continue()
          } else {
            resolve() // Done processing
          }
        }
        
        request.onerror = () => reject(request.error)
      })
    })
  } catch (error) {
    console.error('Error clearing expired cache:', error)
  }
}

// NEW: Page state storage functions
export const savePageState = async (path: string, data?: Record<string, unknown>): Promise<void> => {
  try {
    const state: PageState = {
      id: 'current',
      path,
      timestamp: Date.now(),
      data
    }

    await withTransaction(STORES.PAGE_STATE, 'readwrite', async (store) => {
      const objectStore = store as IDBObjectStore
      await new Promise<void>((resolve, reject) => {
        const request = objectStore.put(state)
        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error)
      })
    })
  } catch (error) {
    console.error('Error saving page state:', error)
  }
}

export const loadPageState = async (): Promise<PageState | null> => {
  try {
    return await withTransaction(STORES.PAGE_STATE, 'readonly', async (store) => {
      const objectStore = store as IDBObjectStore
      return new Promise<PageState | null>((resolve, reject) => {
        const request = objectStore.get('current')
        request.onsuccess = () => resolve(request.result || null)
        request.onerror = () => reject(request.error)
      })
    })
  } catch (error) {
    console.error('Error loading page state:', error)
    return null
  }
}

export const clearPageState = async (): Promise<void> => {
  try {
    await withTransaction(STORES.PAGE_STATE, 'readwrite', async (store) => {
      const objectStore = store as IDBObjectStore
      await new Promise<void>((resolve, reject) => {
        const request = objectStore.delete('current')
        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error)
      })
    })
  } catch (error) {
    console.error('Error clearing page state:', error)
  }
}

// Utility function to get storage stats
export const getStorageStats = async (): Promise<{
  sessions: number
  rooms: number
  preferences: number
  cache: number
}> => {
  try {
    const stats = await withTransaction(
      [STORES.SESSION, STORES.ROOMS, STORES.PREFERENCES, STORES.CACHE],
      'readonly',
      async (stores) => {
        const [sessionStore, roomsStore, prefStore, cacheStore] = stores as IDBObjectStore[]
        
        const counts = await Promise.all([
          new Promise<number>((resolve, reject) => {
            const request = sessionStore.count()
            request.onsuccess = () => resolve(request.result)
            request.onerror = () => reject(request.error)
          }),
          new Promise<number>((resolve, reject) => {
            const request = roomsStore.count()
            request.onsuccess = () => resolve(request.result)
            request.onerror = () => reject(request.error)
          }),
          new Promise<number>((resolve, reject) => {
            const request = prefStore.count()
            request.onsuccess = () => resolve(request.result)
            request.onerror = () => reject(request.error)
          }),
          new Promise<number>((resolve, reject) => {
            const request = cacheStore.count()
            request.onsuccess = () => resolve(request.result)
            request.onerror = () => reject(request.error)
          })
        ])
        
        return {
          sessions: counts[0],
          rooms: counts[1],
          preferences: counts[2],
          cache: counts[3]
        }
      }
    )
    
    return stats
  } catch (error) {
    console.error('Error getting storage stats:', error)
    return { sessions: 0, rooms: 0, preferences: 0, cache: 0 }
  }
} 