import type { AccessedRoom } from '@/types/participant'

const DB_NAME = 'LinkEaseDB'
const DB_VERSION = 1
const STORES = {
  SESSION: 'participantSession',
  ROOMS: 'accessedRooms'
}

interface ParticipantSession {
  participantId: number
  roomId: number
  participantName: string
  accessToken: string
}

// Initialize IndexedDB
const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    
    request.onerror = () => reject(request.error)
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
    }
  })
}

// Session storage functions
export const saveSession = async (session: ParticipantSession): Promise<void> => {
  const db = await initDB()
  const transaction = db.transaction([STORES.SESSION], 'readwrite')
  const store = transaction.objectStore(STORES.SESSION)
  
  await store.put({ ...session, id: 'current' })
}

export const loadSession = async (): Promise<ParticipantSession | null> => {
  try {
    const db = await initDB()
    const transaction = db.transaction([STORES.SESSION], 'readonly')
    const store = transaction.objectStore(STORES.SESSION)
    
    return new Promise((resolve, reject) => {
      const request = store.get('current')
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
  } catch (error) {
    console.error('Error loading session:', error)
    return null
  }
}

export const clearSession = async (): Promise<void> => {
  const db = await initDB()
  const transaction = db.transaction([STORES.SESSION], 'readwrite')
  const store = transaction.objectStore(STORES.SESSION)
  
  await store.delete('current')
}

// Accessed rooms storage functions
export const saveAccessedRooms = async (rooms: AccessedRoom[]): Promise<void> => {
  const db = await initDB()
  const transaction = db.transaction([STORES.ROOMS], 'readwrite')
  const store = transaction.objectStore(STORES.ROOMS)
  
  // Clear existing rooms and add new ones
  await store.clear()
  for (const room of rooms) {
    await store.put(room)
  }
}

export const loadAccessedRooms = async (): Promise<AccessedRoom[]> => {
  try {
    const db = await initDB()
    const transaction = db.transaction([STORES.ROOMS], 'readonly')
    const store = transaction.objectStore(STORES.ROOMS)
    
    return new Promise((resolve, reject) => {
      const request = store.getAll()
      request.onsuccess = () => {
        const rooms = request.result || []
        // Sort by accessedAt date (most recent first)
        rooms.sort((a, b) => new Date(b.accessedAt).getTime() - new Date(a.accessedAt).getTime())
        resolve(rooms)
      }
      request.onerror = () => reject(request.error)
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