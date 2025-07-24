import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { useRoomData } from '@/hooks/useRoomData'
import { useCreateParticipant, useCreateGroup, useRegenerateToken, useDeleteParticipant, useDeleteRoom } from '@/hooks/useMutations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Plus, Copy, Link as LinkIcon, Users, Coins, Check, Trash2, RotateCcw, ArrowLeft, Crown, Loader2, Share } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function RoomDetail() {
  const { t } = useTranslation()
  const { roomId } = useParams<{ roomId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  
  // React Query hooks
  const { data, isLoading, error } = useRoomData(roomId, user?.id)
  
  const createParticipantMutation = useCreateParticipant()
  const createGroupMutation = useCreateGroup()
  const regenerateTokenMutation = useRegenerateToken()
  const deleteParticipantMutation = useDeleteParticipant()
  const deleteRoomMutation = useDeleteRoom()
  
  // Reset form state when modal closes
  const resetForm = () => {
    setNewParticipantName('')
    setSelectedGroupId('none')
    setNewGroupName('')
    setLinkAsAdminParticipant(false)
  }

  // Local state for forms
  const [dialogOpen, setDialogOpen] = useState(false)
  const [newParticipantName, setNewParticipantName] = useState('')
  const [newGroupName, setNewGroupName] = useState('')
  const [selectedGroupId, setSelectedGroupId] = useState('none')
  const [linkAsAdminParticipant, setLinkAsAdminParticipant] = useState(false)
  const [editingGroupId, setEditingGroupId] = useState<number | null>(null)
  const [removingId, setRemovingId] = useState<number | null>(null)
  const [copiedToken, setCopiedToken] = useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  // Reset form when modal closes
  useEffect(() => {
    if (!dialogOpen) {
      resetForm()
    }
  }, [dialogOpen])

  useEffect(() => {
    if (!isLoading && (error || !data)) {
      navigate('/')
    }
  }, [isLoading, error, data, navigate])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">{t('admin.roomDetail.loading')}</p>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return null
  }

  const { room, groups, participants, expenses } = data

  // Calculate stats
  const groupCount = groups.length
  const totalExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0)

  // Check if admin participant already exists
  const hasAdminParticipant = participants.some(participant => participant.admin_user_id === user?.id)

  // Helper function to get selected group name
  const getSelectedGroupName = () => {
    if (selectedGroupId === 'none') return 'Individual'
    const selectedGroup = groups.find(g => g.id.toString() === selectedGroupId)
    return selectedGroup?.name || 'Unknown Group'
  }

  const createParticipant = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newParticipantName.trim()) return

    try {
      const groupId = selectedGroupId !== 'none' ? parseInt(selectedGroupId) : null
      
      // Create the participant
      const createdParticipant = await createParticipantMutation.mutateAsync({
        name: newParticipantName.trim(),
        roomId: room.id,
        groupId,
        admin_user_id: linkAsAdminParticipant ? user?.id : null
      })

      // Handle admin participant logic
      if (linkAsAdminParticipant) {
        console.log('Admin participant created:', createdParticipant)
        // TODO: Redirect to participant view
      }

      setNewParticipantName('')
      setSelectedGroupId('none')
      setLinkAsAdminParticipant(false)
      setDialogOpen(false)
    } catch (error) {
      console.error('Error creating participant:', error)
    }
  }

  const regenerateToken = async (participantId: number) => {
    if (!roomId) return

    try {
      await regenerateTokenMutation.mutateAsync({
        participantId,
        roomId: parseInt(roomId)
      })
    } catch (error) {
      console.error('Error regenerating token:', error)
    }
  }

  const copyAccessLink = async (token: string) => {
    const link = `${window.location.origin}/#${token}`
    try {
      await navigator.clipboard.writeText(link)
      setCopiedToken('link-' + token)
      setTimeout(() => setCopiedToken(null), 2000)
    } catch (error) {
      console.error('Failed to copy link:', error)
    }
  }

  const copyToken = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token)
      setCopiedToken('token-' + token)
      setTimeout(() => setCopiedToken(null), 2000)
    } catch (error) {
      console.error('Failed to copy token:', error)
    }
  }

  const shareAccessLink = async (token: string, participantName: string) => {
    const shareUrl = `${window.location.origin}/#/room/${token}`
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${t('admin.roomDetail.share.title')} - ${room.name}`,
          text: t('admin.roomDetail.share.text', { name: participantName, room: room.name }),
          url: shareUrl,
        })
      } catch (error) {
        if (error instanceof Error && error.name !== 'AbortError') {
          console.error('Error sharing:', error)
          // Fallback to copying the link
          await copyAccessLink(token)
        }
      }
    } else {
      // Fallback for browsers that don't support Web Share API
      await copyAccessLink(token)
    }
  }

  const removeParticipant = async (participantId: number) => {
    setRemovingId(participantId)
    deleteParticipantMutation.mutate(
      { participantId, roomId: room.id.toString() },
      {
        onSettled: () => setRemovingId(null),
        onError: (error) => {
          alert('Failed to remove participant.')
          console.error('Error removing participant:', error)
        },
      }
    )
  }

  // Group participants by group
  const groupedParticipants = groups.map(group => ({
    group,
    participants: participants.filter(p => p.group_id === group.id)
  }))
  const ungroupedParticipants = participants.filter(p => !p.group_id)

  const handleAddNewGroup = async () => {
    if (!newGroupName.trim()) return

    try {
      const newGroup = await createGroupMutation.mutateAsync({
        name: newGroupName.trim(),
        roomId: parseInt(roomId!)
      })

      setNewGroupName('')
      setSelectedGroupId(newGroup.id.toString())

      // Scroll to the latest group
      setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight
        }
      }, 100)
    } catch (error) {
      console.error('Error creating group:', error)
    }
  }

  const deleteRoom = async () => {
    if (!roomId) return

    try {
      await deleteRoomMutation.mutateAsync(parseInt(roomId))
      setDeleteDialogOpen(false)
      navigate('/admin')
    } catch (error) {
      console.error("Error deleting room:", error)
    }
  }

  return (
    <div className="min-h-full bg-background">
      {/* iOS-Style Sticky Header */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border/50">
        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/admin')}
              className="h-10 w-10 p-0 rounded-full hover:bg-muted/50"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex-1 min-w-0">
              <h1 className="text-xl font-bold text-foreground truncate">{room.name}</h1>
              <p className="text-sm text-muted-foreground">
                Created {new Date(room.created_at).toLocaleDateString()}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeleteDialogOpen(true)}
              className="h-10 w-10 p-0 rounded-full hover:bg-destructive/10 text-destructive"
              aria-label="Delete room"
            >
              <Trash2 className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>

      {/* iOS-Style Content */}
      <div className="px-4 py-6 space-y-6">
        {/* iOS-Style Stats Cards */}
        <div className="grid grid-cols-3 gap-3">
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardContent className="p-4 text-center">
              <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto mb-2">
                <Users className="h-4 w-4 text-gray-600 dark:text-gray-400" />
              </div>
              <div className="text-xs font-medium text-muted-foreground mb-1">{t('admin.roomDetail.stats.groups')}</div>
              <div className="text-lg font-bold text-foreground">{groupCount}</div>
            </CardContent>
          </Card>
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardContent className="p-4 text-center">
              <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto mb-2">
                <Users className="h-4 w-4 text-gray-600 dark:text-gray-400" />
              </div>
              <div className="text-xs font-medium text-muted-foreground mb-1">{t('admin.roomDetail.stats.participants')}</div>
              <div className="text-lg font-bold text-foreground">{participants.length}</div>
            </CardContent>
          </Card>
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardContent className="p-4 text-center">
              <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto mb-2">
                <Coins className="h-4 w-4 text-gray-600 dark:text-gray-400" />
              </div>
              <div className="text-xs font-medium text-muted-foreground mb-1">{t('admin.roomDetail.stats.expenses')}</div>
              <div className="text-lg font-bold text-foreground">
                {totalExpenses.toFixed(2)}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* iOS-Style Empty State */}
        {participants.length === 0 && groupedParticipants.length === 0 ? (
          <div className="flex flex-col items-center justify-center min-h-[40vh] text-center">
            <div className="w-20 h-20 rounded-full bg-muted/50 flex items-center justify-center mb-6">
              <Users className="w-10 h-10 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">{t('admin.roomDetail.empty.title')}</h3>
            <p className="text-muted-foreground mb-8 max-w-sm">
              {t('admin.roomDetail.empty.description')}
            </p>
            <Button 
              onClick={() => setDialogOpen(true)}
              size="lg"
              className="rounded-full px-8"
            >
              <Plus className="w-5 h-5 mr-2" />
              {t('admin.roomDetail.empty.action')}
            </Button>
          </div>
        ) : (
          <>
            {/* iOS-Style Groups & Participants */}
            <div className="space-y-4">
              {/* Grouped participants */}
              {groupedParticipants.map(({ group, participants }) => (
                <Card key={group.id} className="bg-card/50 backdrop-blur-sm border-border/50">
                  <CardHeader className="pb-3 flex flex-row items-center justify-between">
                    <CardTitle className="text-lg font-semibold text-foreground">{group.name}</CardTitle>
                    <button
                      className="text-sm text-primary hover:text-primary/80 px-3 py-1 rounded-full hover:bg-primary/10 transition-colors"
                      onClick={() => setEditingGroupId(editingGroupId === group.id ? null : group.id)}
                    >
                      {editingGroupId === group.id ? t('admin.roomDetail.group.done') : t('admin.roomDetail.group.edit')}
                    </button>
                  </CardHeader>
                  <CardContent className="py-0">
                    {participants.length === 0 ? (
                      <div className="text-center text-sm text-muted-foreground py-6">
                        {t('admin.roomDetail.empty.description')}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {participants.map((participant) => (
                          <div key={participant.id} className="p-4 rounded-xl hover:bg-muted/30 transition-all duration-200 group border border-transparent hover:border-border/50">
                            {/* Content Section */}
                            <div className="mb-3">
                              {/* Name and Admin Badge Row */}
                              <div className="flex items-center gap-2 mb-3">
                                <span className="font-semibold text-foreground truncate">{participant.name}</span>
                                {participant.admin_user_id === user?.id && (
                                  <Crown className="h-4 w-4 text-amber-500 flex-shrink-0" />
                                )}
                              </div>
                              
                              {/* Token Row */}
                              <div className="mb-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-muted-foreground font-medium">Token:</span>
                                  <span className="font-mono text-xs bg-muted/50 px-3 py-1.5 rounded-lg border border-border/30 break-all">{participant.access_token}</span>
                                </div>
                              </div>
                              
                              {/* Status Row */}
                              <div className="flex items-center gap-2">
                                <span className={cn(
                                  "text-xs font-semibold px-3 py-1.5 rounded-full",
                                  participant.token_used 
                                    ? "bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800" 
                                    : "bg-green-50 text-green-700 border border-green-200 dark:bg-green-900/20 dark:text-green-300 dark:border-green-800"
                                )}>
                                  {participant.token_used ? t('admin.roomDetail.participant.tokenStatus.used') : t('admin.roomDetail.participant.tokenStatus.available')}
                                </span>
                              </div>
                            </div>
                            
                            {/* Action Buttons Row */}
                            <div className="flex items-center gap-2 pt-2 border-t border-border/30">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-9 w-9 rounded-full hover:bg-muted/50 transition-colors"
                                onClick={() => copyAccessLink(participant.access_token)}
                                aria-label={t('admin.roomDetail.participants.actions.copyLink')}
                              >
                                {copiedToken === 'link-' + participant.access_token ? (
                                  <Check className="h-4 w-4 text-green-500" />
                                ) : (
                                  <LinkIcon className="h-4 w-4" />
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-9 w-9 rounded-full hover:bg-muted/50 transition-colors"
                                onClick={() => shareAccessLink(participant.access_token, participant.name)}
                                aria-label={t('admin.roomDetail.participants.actions.share')}
                              >
                                <Share className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-9 w-9 rounded-full hover:bg-muted/50 transition-colors"
                                onClick={() => copyToken(participant.access_token)}
                                aria-label={t('admin.roomDetail.participants.actions.copyToken')}
                              >
                                {copiedToken === 'token-' + participant.access_token ? (
                                  <Check className="h-4 w-4 text-green-500" />
                                ) : (
                                  <Copy className="h-4 w-4" />
                                )}
                              </Button>
                              {participant.token_used && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-9 w-9 rounded-full hover:bg-muted/50 transition-colors"
                                  onClick={() => regenerateToken(participant.id)}
                                  aria-label={t('admin.roomDetail.participants.actions.regenerateToken')}
                                >
                                  <RotateCcw className="h-4 w-4" />
                                </Button>
                              )}
                              {editingGroupId === group.id && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-9 w-9 rounded-full text-destructive hover:text-destructive hover:bg-destructive/10 transition-colors"
                                  onClick={() => removeParticipant(participant.id)}
                                  disabled={removingId === participant.id}
                                  aria-label={t('admin.roomDetail.participants.actions.remove')}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}

              {/* Ungrouped participants */}
              {ungroupedParticipants.length > 0 && (
                <Card className="bg-card/50 backdrop-blur-sm border-border/50">
                  <CardHeader>
                    <CardTitle className="text-lg font-semibold text-foreground">{t('admin.roomDetail.participants.individual')}</CardTitle>
                  </CardHeader>
                  <CardContent className="py-0">
                    <div className="space-y-1">
                      {ungroupedParticipants.map((participant) => (
                        <div key={participant.id} className="p-4 rounded-xl hover:bg-muted/30 transition-all duration-200 group border border-transparent hover:border-border/50">
                          {/* Content Section */}
                          <div className="mb-3">
                            {/* Name and Admin Badge Row */}
                            <div className="flex items-center gap-2 mb-3">
                              <span className="font-semibold text-foreground truncate">{participant.name}</span>
                              {participant.admin_user_id === user?.id && (
                                <Crown className="h-4 w-4 text-amber-500 flex-shrink-0" />
                              )}
                            </div>
                            
                            {/* Token Row */}
                            <div className="mb-2">
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-muted-foreground font-medium">Token:</span>
                                <span className="font-mono text-xs bg-muted/50 px-3 py-1.5 rounded-lg border border-border/30 break-all">{participant.access_token}</span>
                              </div>
                            </div>
                            
                            {/* Status Row */}
                            <div className="flex items-center gap-2">
                              <span className={cn(
                                "text-xs font-semibold px-3 py-1.5 rounded-full",
                                participant.token_used 
                                  ? "bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800" 
                                  : "bg-green-50 text-green-700 border border-green-200 dark:bg-green-900/20 dark:text-green-300 dark:border-green-800"
                              )}>
                                {participant.token_used ? t('admin.roomDetail.participant.tokenStatus.used') : t('admin.roomDetail.participant.tokenStatus.available')}
                              </span>
                            </div>
                          </div>
                          
                          {/* Action Buttons Row */}
                          <div className="flex items-center gap-2 pt-2 border-t border-border/30">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-9 w-9 rounded-full hover:bg-muted/50 transition-colors"
                              onClick={() => copyAccessLink(participant.access_token)}
                              aria-label={t('admin.roomDetail.participants.actions.copyLink')}
                            >
                              {copiedToken === 'link-' + participant.access_token ? (
                                <Check className="h-4 w-4 text-green-500" />
                              ) : (
                                <LinkIcon className="h-4 w-4" />
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-9 w-9 rounded-full hover:bg-muted/50 transition-colors"
                              onClick={() => shareAccessLink(participant.access_token, participant.name)}
                              aria-label={t('admin.roomDetail.participants.actions.share')}
                            >
                              <Share className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-9 w-9 rounded-full hover:bg-muted/50 transition-colors"
                              onClick={() => copyToken(participant.access_token)}
                              aria-label={t('admin.roomDetail.participants.actions.copyToken')}
                            >
                              {copiedToken === 'token-' + participant.access_token ? (
                                <Check className="h-4 w-4 text-green-500" />
                              ) : (
                                <Copy className="h-4 w-4" />
                              )}
                            </Button>
                            {participant.token_used && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-9 w-9 rounded-full hover:bg-muted/50 transition-colors"
                                onClick={() => regenerateToken(participant.id)}
                                aria-label={t('admin.roomDetail.participants.actions.regenerateToken')}
                              >
                                <RotateCcw className="h-4 w-4" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-9 w-9 rounded-full text-destructive hover:text-destructive hover:bg-destructive/10 transition-colors"
                              onClick={() => removeParticipant(participant.id)}
                              disabled={removingId === participant.id}
                              aria-label={t('admin.roomDetail.participants.actions.remove')}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </>
        )}

        {/* iOS-Style Single Floating Action Button */}
        <div className="fixed bottom-20 right-4 z-50">
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <Button
              onClick={() => setDialogOpen(true)}
              size="lg"
              className={cn(
                "w-14 h-14 rounded-full shadow-lg",
                "bg-primary hover:bg-primary/90",
                "transition-all duration-200",
                "hover:scale-110 active:scale-95",
                "flex items-center justify-center p-0"
              )}
            >
              <Plus className="w-6 h-6" />
            </Button>
            <DialogContent className="p-0 max-w-md mx-auto">
              {/* iOS-Style Modal Header */}
              <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border/50 px-6 py-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-semibold text-foreground">Add Participant</h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDialogOpen(false)}
                    className="h-8 w-8 p-0 rounded-full hover:bg-muted/50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              
              {/* iOS-Style Modal Content */}
              <div className="p-6 space-y-6">
                <form onSubmit={createParticipant} className="space-y-6">
                  {/* Participant Name */}
                  <div className="space-y-2">
                    <Label htmlFor="newParticipantName" className="text-sm font-medium text-foreground">
                      {t('admin.roomDetail.participant.name')}
                    </Label>
                    <Input
                      id="newParticipantName"
                      value={newParticipantName}
                      onChange={(e) => setNewParticipantName(e.target.value)}
                      placeholder={t('admin.roomDetail.participant.namePlaceholder')}
                      required
                      className="h-12 text-base"
                    />
                  </div>

                  {/* Group Selection */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">
                      {t('admin.roomDetail.participant.groupSelect')}
                    </Label>
                    
                    {/* Currently Selected Group Indicator */}
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/30 border border-border/50">
                      <span className="text-sm font-medium text-foreground">
                        {getSelectedGroupName()}
                      </span>
                    </div>
                    
                    {/* Groups List with Inline Creation */}
                    <div className="space-y-2">
                      {/* Scrollable Groups Area */}
                      <div className="relative" ref={scrollContainerRef}>
                        <div className="max-h-[200px] overflow-y-auto rounded-xl border border-border/30 bg-muted/10 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent hover:scrollbar-thumb-gray-400">
                          <div className="p-2 space-y-1">
                            {/* Existing Groups */}
                            {groups.map((group) => (
                              <div 
                                key={group.id}
                                className={cn(
                                  "flex items-center p-3 rounded-lg border-2 cursor-pointer transition-colors",
                                  selectedGroupId === group.id.toString() 
                                    ? "border-primary bg-primary/5" 
                                    : "border-border hover:border-border/80"
                                )}
                                onClick={() => {
                                  // If already selected, deselect it (go back to individual)
                                  if (selectedGroupId === group.id.toString()) {
                                    setSelectedGroupId('none')
                                  } else {
                                    setSelectedGroupId(group.id.toString())
                                  }
                                }}
                              >
                                <span className="text-sm font-medium text-foreground">
                                  {group.name}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                        {/* Scroll indicator */}
                        {groups.length > 3 && (
                          <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-8 h-1 bg-gradient-to-r from-transparent via-gray-300 to-transparent rounded-full opacity-60"></div>
                        )}
                      </div>

                      {/* Inline Add New Group */}
                      <div className="flex items-center gap-2 p-3 rounded-lg border-2 border-border">
                        <Input
                          value={newGroupName}
                          onChange={(e) => setNewGroupName(e.target.value)}
                          placeholder="Add a new group"
                          className="flex-1 h-8 text-sm border-0 p-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newGroupName.trim()) {
                              handleAddNewGroup()
                            }
                          }}
                        />
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleAddNewGroup}
                          disabled={!newGroupName.trim() || createGroupMutation.isPending}
                          className="h-8 w-8 p-0 rounded-full"
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Admin Participant Checkbox */}
                  <div className="flex items-center space-x-3 p-4 rounded-lg bg-muted/30 border border-border/50">
                    <input
                      type="checkbox"
                      id="linkAsAdminParticipant"
                      checked={linkAsAdminParticipant}
                      onChange={(e) => setLinkAsAdminParticipant(e.target.checked)}
                      disabled={hasAdminParticipant}
                      className="h-4 w-4 text-primary border-border rounded focus:ring-primary focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                    <Label 
                      htmlFor="linkAsAdminParticipant" 
                      className={cn(
                        "text-sm font-medium cursor-pointer",
                        hasAdminParticipant && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      Link my account to this participant
                      {hasAdminParticipant && (
                        <span className="block text-xs text-muted-foreground mt-1">
                          You already have a linked participant in this room
                        </span>
                      )}
                    </Label>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3 pt-4">
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => setDialogOpen(false)}
                      className="flex-1 h-12"
                      disabled={createParticipantMutation.isPending}
                    >
                      {t('admin.roomDetail.participant.cancel')}
                    </Button>
                    <Button 
                      type="submit" 
                      disabled={createParticipantMutation.isPending}
                      className="flex-1 h-12"
                    >
                      {createParticipantMutation.isPending 
                        ? t('admin.roomDetail.participant.adding') 
                        : t('admin.roomDetail.actions.addParticipant')}
                    </Button>
                  </div>
                </form>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="p-0 max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-foreground">
              {t('admin.roomDetail.delete.title')}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {t('admin.roomDetail.delete.description')}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 p-6">
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              {t('admin.roomDetail.delete.cancel')}
            </Button>
            <Button variant="destructive" onClick={deleteRoom}>
              {deleteRoomMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="mr-2 h-4 w-4" />
              )}
              {t('admin.roomDetail.delete.confirm')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
} 