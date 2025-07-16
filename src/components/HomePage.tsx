import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { useAuth } from '@/hooks/useAuth'
import { useAdminRooms } from '@/hooks/useRoomData'
import { useCreateRoom, useDeleteRoom } from '@/hooks/useMutations'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription, DrawerClose } from '@/components/ui/drawer'
import { Users, Coins, Trash2, Download, Share2, Plus, X, Loader2, ArrowRight } from 'lucide-react'
import { canInstallPWA } from '@/lib/utils'
import type { BeforeInstallPromptEvent } from '@/types/pwa'
import type { AccessedRoom } from '@/types/participant'
import { useQueryClient } from '@tanstack/react-query'

interface AdminRoom {
  id: number
  name: string
  created_at: string
  participant_count: number
  total_expenses: number
}

interface ParticipantWithRoom {
  id: number
  name: string
  access_token: string
  token_used: boolean
  room: {
    id: number
    name: string
  }
}

interface ValidatedParticipant {
  id: number
  name: string
  roomId: number
  roomName: string
  token: string
}

export default function HomePage() {
  const navigate = useNavigate()
  const { user, signIn, signUp } = useAuth()
  const { participantId, roomId, accessedRooms, isLoading: participantLoading, setParticipant } = useParticipant()
  const { data: adminRooms, isLoading: adminRoomsLoading } = useAdminRooms(user?.id)
  const createRoomMutation = useCreateRoom()
  const deleteRoomMutation = useDeleteRoom()
  const queryClient = useQueryClient()
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showInstallPrompt, setShowInstallPrompt] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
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

  // Access validation state
  const [isValidating, setIsValidating] = useState(false)
  const [validationError, setValidationError] = useState('')
  const [validatedParticipant, setValidatedParticipant] = useState<ValidatedParticipant | null>(null)
  const [isEntering, setIsEntering] = useState(false)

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

  // Validate access token from hashbang
  useEffect(() => {
    const validateHashbangToken = async () => {
      if (!window.location.hash) return
      
      const token = window.location.hash.replace(/^#/, '')
      if (!/^[a-zA-Z0-9-]{6,}$/.test(token)) return

      setIsValidating(true)
      setValidationError('')

      try {
        // Try to validate the token
        const { data: participant, error: checkError } = await supabase
          .from('participants')
          .select(`
            id,
            name,
            access_token,
            token_used,
            room:rooms (
              id,
              name
            )
          `)
          .eq('access_token', token)
          .single<ParticipantWithRoom>()

        if (checkError || !participant) {
          setValidationError('Invalid access code')
          setIsValidating(false)
          return
        }

        if (participant.token_used) {
          setValidationError('This access code has already been used')
          setIsValidating(false)
          return
        }

        // Store validated participant data
        setValidatedParticipant({
          id: participant.id,
          name: participant.name,
          roomId: participant.room.id,
          roomName: participant.room.name,
          token: token
        })

        // Clear hash from URL
        window.location.hash = ''
        
        setIsValidating(false)
      } catch (error) {
        console.error('Error validating access code:', error)
        setValidationError('Failed to validate access code')
        setIsValidating(false)
      }
    }

    validateHashbangToken()
  }, [])

  const handleEnterRoom = async () => {
    if (!validatedParticipant) return

    setIsEntering(true)
    setValidationError('')

    try {
      // Mark token as used with optimistic locking
      const { error: updateError } = await supabase
        .from('participants')
        .update({ token_used: true })
        .eq('id', validatedParticipant.id)
        .eq('access_token', validatedParticipant.token)
        .eq('token_used', false)

      if (updateError) {
        // Double-check if token was used by another session
        const { data: refreshCheck, error: refreshError } = await supabase
          .from('participants')
          .select('token_used')
          .eq('id', validatedParticipant.id)
          .single()

        if (refreshError || (refreshCheck && refreshCheck.token_used)) {
          setValidationError('This access code has already been used')
          setIsEntering(false)
          return
        }

        setValidationError('Failed to activate access code')
        setIsEntering(false)
        return
      }

      // Invalidate all relevant caches
      queryClient.invalidateQueries({ queryKey: ['validate-token'] })
      queryClient.invalidateQueries({ queryKey: ['room', validatedParticipant.roomId.toString()] })
      queryClient.invalidateQueries({ queryKey: ['participant-data'] })
      queryClient.invalidateQueries({ queryKey: ['admin-rooms'] })

      // Set participant context and navigate to room
      await setParticipant(
        validatedParticipant.id,
        validatedParticipant.roomId,
        validatedParticipant.name,
        validatedParticipant.token,
        validatedParticipant.roomName
      )
      navigate('/room')
    } catch (error) {
      console.error('Error entering room:', error)
      setValidationError('Failed to enter room')
      setIsEntering(false)
    }
  }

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

        {validatedParticipant ? (
          // Welcome Card for validated participant
          <Card className="w-full max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>Welcome, {validatedParticipant.name}!</CardTitle>
              <CardDescription>You're about to join {validatedParticipant.roomName}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Once you enter the room, you'll be able to:
              </p>
              <ul className="text-sm text-muted-foreground list-disc list-inside space-y-2">
                <li>Add your expenses</li>
                <li>See the group's total spending</li>
                <li>Track who owes what</li>
                <li>Get real-time updates</li>
              </ul>
              <Button
                className="w-full"
                onClick={handleEnterRoom}
                disabled={isEntering}
              >
                {isEntering ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Entering...
                  </>
                ) : (
                  <>
                    Enter Room
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
              {validationError && (
                <p className="text-sm text-destructive text-center">{validationError}</p>
              )}
            </CardContent>
          </Card>
        ) : (
          // Join Room Card
          <Card className="w-full max-w-md mx-auto">
            <CardHeader>
              <CardTitle>Join a Room</CardTitle>
            </CardHeader>
            <CardContent>
              {isValidating ? (
                <div className="text-center py-4">
                  <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
                  <p className="text-muted-foreground">Validating access code...</p>
                </div>
              ) : (
                <form onSubmit={handleJoinRoom} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="code">Access Code</Label>
                    <Input
                      id="code"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="Enter your access code"
                    />
                  </div>
                  {(codeError || validationError) && (
                    <p className="text-sm text-destructive">
                      {codeError || validationError}
                    </p>
                  )}
                  <Button type="submit" className="w-full">
                    Join Room
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        )}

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