export interface AccessedRoom {
  roomId: number
  roomName: string
  participantId: number
  participantName: string
  accessToken: string
  accessedAt: string
}

export interface ParticipantContextType {
  participantId: number | null
  roomId: number | null
  participantName: string | null
  accessToken: string | null
  accessedRooms: AccessedRoom[]
  isLoading: boolean
  setParticipant: (id: number, roomId: number, name: string, token: string, roomName: string) => Promise<void>
  clearParticipant: () => Promise<void>
  addAccessedRoom: (roomId: number, roomName: string, participantId: number, participantName: string, accessToken: string) => Promise<void>
} 