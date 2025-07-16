import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { useAuth } from '@/hooks/useAuth'
import { useAdminRooms } from '@/hooks/useRoomData'
import { useCreateRoom, useDeleteRoom } from '@/hooks/useMutations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription, DrawerClose } from '@/components/ui/drawer'
import { Users, Coins, Trash2, Download, Share2, Plus, X } from 'lucide-react'
import { canInstallPWA } from '@/lib/utils'
import type { BeforeInstallPromptEvent } from '@/types/pwa'
import type { AccessedRoom } from '@/types/participant'

interface AdminRoom {
  id: number
  name: string
  created_at: string
  participant_count: number
  total_expenses: number
}

export default function HomePage() {
  const navigate = useNavigate()
  const { user, signIn, signUp } = useAuth()
  const { participantId, roomId, accessedRooms, isLoading: participantLoading, setParticipant } = useParticipant()
  const { data: adminRooms, isLoading: adminRoomsLoading } = useAdminRooms(user?.id)
  const createRoomMutation = useCreateRoom()
  const deleteRoomMutation = useDeleteRoom()

  // PWA state
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showInstallPrompt, setShowInstallPrompt] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Detect device type
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream
  const isAndroid = /Android/.test(navigator.userAgent)
  console.log('PWA Debug - Device detection:', { isIOS, isAndroid })

  // Debug logs for PWA state
  useEffect(() => {
    console.log('PWA Debug - State update:', {
      canInstall: canInstallPWA(),
      showInstallPrompt,
      hasDeferredPrompt: !!deferredPrompt
    })
  }, [showInstallPrompt, deferredPrompt])

  // Show install prompt for iOS devices
  useEffect(() => {
    if (isIOS && canInstallPWA()) {
      console.log('PWA Debug - iOS device detected, showing install prompt')
      setShowInstallPrompt(true)
    }
  }, [isIOS])

  // Handle PWA installation prompt
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: BeforeInstallPromptEvent) => {
      console.log('PWA Debug - beforeinstallprompt event fired')
      e.preventDefault()
      setDeferredPrompt(e)
      if (canInstallPWA()) {
        console.log('PWA Debug - Setting showInstallPrompt to true')
        setShowInstallPrompt(true)
      }
    }

    if (isAndroid || (!isIOS && !isAndroid)) {
      console.log('PWA Debug - Adding beforeinstallprompt event listener')
      window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt as EventListener)
    }

    return () => {
      if (isAndroid || (!isIOS && !isAndroid)) {
        console.log('PWA Debug - Removing beforeinstallprompt event listener')
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt as EventListener)
      }
    }
  }, [isAndroid, isIOS])

  // Show install drawer after delay
  useEffect(() => {
    if (showInstallPrompt) {
      const timer = setTimeout(() => {
        setDrawerOpen(true)
      }, 500)
      return () => clearTimeout(timer)
    }
  }, [showInstallPrompt])

  // Handle PWA installation
  const handleInstall = async () => {
    console.log('PWA Debug - Install button clicked')
    if (!isIOS && deferredPrompt) {
      console.log('PWA Debug - Triggering install prompt')
      await deferredPrompt.prompt()
      const choiceResult = await deferredPrompt.userChoice
      console.log('PWA Debug - User choice:', choiceResult.outcome)
      if (choiceResult.outcome === 'accepted') {
        console.log('PWA Debug - Installation accepted')
        setShowInstallPrompt(false)
      }
      setDeferredPrompt(null)
    } else {
      console.log('PWA Debug - No deferred prompt available')
    }
  }

  // Local state
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const [newRoomName, setNewRoomName] = useState('')
  const [createRoomDialogOpen, setCreateRoomDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [roomToDelete, setRoomToDelete] = useState<AdminRoom | null>(null)
  
  // Auth state
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authDialogOpen, setAuthDialogOpen] = useState(false)

  // Pre-fill join code from hashbang (for PWA/sessionless onboarding)
  useEffect(() => {
    if (!code && window.location.hash) {
      // Accept only numeric, alphanumeric, or UUID codes, e.g. #1234567 or #abcDEF12 or #d3b99807-d2ee-4594-84f5-37bf6f96e2b8
      const hash = window.location.hash.replace(/^#/, '')
      if (/^[a-zA-Z0-9-]{6,}$/.test(hash)) {
        setCode(hash)
      }
    }
  }, [code])

  useEffect(() => {
    // Wait for localStorage loading to complete
    if (participantLoading) return
    
    // If user already has a participant session, redirect to room
    if (participantId && roomId) {
      navigate('/room')
      return
    }
  }, [participantId, roomId, participantLoading, navigate])

  // Show loading while context initializes
  if (participantLoading || adminRoomsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim()) {
      setCodeError('Please enter your access code.')
      return
    }

    // Extract token from full URL if pasted
    let token = code.trim()
    try {
      const url = new URL(token)
      const pathParts = url.pathname.split('/')
      token = pathParts[pathParts.length - 1]
    } catch {
      // Not a URL, use the code as is
    }

    setCodeError('')
    navigate(`/access/${token}`)
  }

  const handleCreateRoom = () => {
    if (!user) {
      setAuthDialogOpen(true)
      return
    }
    setCreateRoomDialogOpen(true)
  }

  const handleAccessRoom = async (room: AccessedRoom) => {
    // Set the participant context with stored data
    await setParticipant(
      room.participantId,
      room.roomId,
      room.participantName,
      room.accessToken,
      room.roomName
    )
    
    // Navigate directly to the room
    navigate('/room')
  }

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthLoading(true)
    setAuthError('')

    try {
      const { error } = isSignUp 
        ? await signUp(email, password)
        : await signIn(email, password)

      if (error) {
        setAuthError(error.message)
      } else {
        setAuthDialogOpen(false)
        setEmail('')
        setPassword('')
      }
    } catch {
      setAuthError('An unexpected error occurred')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleCreateRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !newRoomName.trim()) return

    try {
      await createRoomMutation.mutateAsync({
        name: newRoomName.trim(),
        admin_id: user.id
      })

      setNewRoomName('')
      setCreateRoomDialogOpen(false)
    } catch (error) {
      console.error('Error creating room:', error)
    }
  }

  const handleDeleteClick = (e: React.MouseEvent, room: AdminRoom) => {
    e.stopPropagation()
    setRoomToDelete(room)
    setDeleteDialogOpen(true)
  }

  const deleteRoom = async () => {
    if (!roomToDelete) return

    try {
      await deleteRoomMutation.mutateAsync(roomToDelete.id)
      setDeleteDialogOpen(false)
      setRoomToDelete(null)
    } catch (error) {
      console.error('Error deleting room:', error)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Remove the install card and add the drawer */}
        <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
          <DrawerContent>
            <div className="relative">
              <DrawerClose asChild className="absolute right-2 top-[-18px]">
                <Button variant="ghost" size="icon">
                  <X className="h-4 w-4" />
                </Button>
              </DrawerClose>
              <DrawerHeader className="pr-12">
                <DrawerTitle>Install ShareSplit App</DrawerTitle>
                <DrawerDescription>
                  Install ShareSplit on your device for the best experience
                </DrawerDescription>
              </DrawerHeader>
              <div className="p-4 pt-0">
                {isIOS ? (
                  <div className="space-y-3">
                    <p className="font-medium">To install on iOS:</p>
                    <ol className="list-decimal list-inside space-y-2 text-sm">
                      <li>Tap the <Share2 className="inline h-4 w-4 mx-1" /> Share button in Safari</li>
                      <li>Scroll down and tap "Add to Home Screen" <Plus className="inline h-4 w-4 mx-1" /></li>
                      <li>Tap "Add" to install ShareSplit</li>
                    </ol>
                    <p className="text-sm text-muted-foreground mt-2">
                      Note: Installation only works in Safari browser
                    </p>
                  </div>
                ) : (
                  <div className="flex justify-between items-center">
                    <div className="space-y-1">
                      <p className="font-medium">One-click install:</p>
                      <p className="text-sm text-muted-foreground">Get quick access from your home screen</p>
                    </div>
                    <Button onClick={handleInstall} variant="default">
                      <Download className="mr-2 h-4 w-4" />
                      Install App
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </DrawerContent>
        </Drawer>

        {/* App Logo */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">💰</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            ShareSplit
          </h1>
        </div>

        {/* Join Room Form */}
        <div className="mb-6">
          <form onSubmit={handleJoinRoom} className="flex flex-col gap-3">
            <input
              type="text"
              value={code}
              onChange={e => setCode(e.target.value)}
              placeholder="Enter room code"
              className="w-full border rounded-xl px-4 py-3 text-lg focus:outline-none focus:ring focus:border-primary bg-muted/10"
              autoFocus
            />
            {codeError && <div className="text-destructive text-sm">{codeError}</div>}
            <Button
              type="submit"
              className="w-full py-6 text-lg rounded-xl"
            >
              Join Room
            </Button>
          </form>
        </div>

        {/* Create Room CTA */}
        <div className="mb-8">
          <Button 
            onClick={handleCreateRoom}
            variant="outline"
            className="w-full py-6 text-lg rounded-xl border-2"
          >
            Create a Room
          </Button>
        </div>

        {/* Recently Accessed Rooms */}
        {accessedRooms.length > 0 && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-lg">Recently Joined Rooms</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {accessedRooms.map(room => (
                  <Button
                    key={room.roomId}
                    variant="ghost"
                    className="w-full justify-start text-left h-auto py-3"
                    onClick={() => handleAccessRoom(room)}
                  >
                    <div>
                      <div className="font-medium">{room.roomName}</div>
                      <div className="text-sm text-muted-foreground">
                        Joined as {room.participantName}
                      </div>
                    </div>
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Admin Rooms */}
        {user && adminRooms && adminRooms.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Your Rooms</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {adminRooms.map(room => (
                  <div
                    key={room.id}
                    className="w-full relative group flex items-center p-3 rounded-md hover:bg-accent cursor-pointer"
                    onClick={() => navigate(`/room/${room.id}`)}
                  >
                    <div className="flex-1">
                      <div className="font-medium">{room.name}</div>
                      <div className="text-sm text-muted-foreground flex items-center gap-4">
                        <span className="flex items-center">
                          <Users className="h-3 w-3 mr-1" />
                          {room.participant_count}
                        </span>
                        <span className="flex items-center">
                          <Coins className="h-3 w-3 mr-1" />
                          ${room.total_expenses.toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive hover:bg-destructive/10 p-1 h-8 w-8"
                      onClick={(e) => handleDeleteClick(e, room)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Auth Dialog */}
        <Dialog open={authDialogOpen} onOpenChange={setAuthDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{isSignUp ? 'Create Account' : 'Sign In'}</DialogTitle>
              <DialogDescription>
                {isSignUp 
                  ? 'Create an account to manage your expense sharing rooms'
                  : 'Sign in to create and manage rooms'
                }
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>

              {authError && (
                <div className="text-sm text-destructive">
                  {authError}
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Button 
                  type="submit" 
                  disabled={authLoading}
                >
                  {authLoading ? 'Loading...' : (isSignUp ? 'Create Account' : 'Sign In')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsSignUp(!isSignUp)}
                >
                  {isSignUp 
                    ? 'Already have an account? Sign in'
                    : "Don't have an account? Create one"
                  }
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Create Room Dialog */}
        <Dialog open={createRoomDialogOpen} onOpenChange={setCreateRoomDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Room</DialogTitle>
              <DialogDescription>
                Create a new expense sharing room for your group.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateRoomSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="roomName">Room Name</Label>
                <Input
                  id="roomName"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="e.g., Costa Rica Trip, Apartment Bills"
                  required
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setCreateRoomDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={createRoomMutation.isPending}>
                  {createRoomMutation.isPending ? 'Creating...' : 'Create Room'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Room Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Room</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete "{roomToDelete?.name}"? This action cannot be undone and will delete all participants and expenses in this room.
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end space-x-2">
              <Button 
                type="button" 
                variant="ghost" 
                onClick={() => {
                  setDeleteDialogOpen(false)
                  setRoomToDelete(null)
                }}
              >
                Cancel
              </Button>
              <Button 
                variant="destructive" 
                onClick={deleteRoom}
                disabled={deleteRoomMutation.isPending}
              >
                {deleteRoomMutation.isPending ? 'Deleting...' : 'Delete Room'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
} 