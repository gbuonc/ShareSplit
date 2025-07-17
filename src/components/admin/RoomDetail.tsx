import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { useRoomData } from '@/hooks/useRoomData'
import { useRealtimeSync } from '@/hooks/useRealtimeSync'
import { useCreateParticipant, useCreateGroup, useRegenerateToken, useDeleteParticipant } from '@/hooks/useMutations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Copy, Link as LinkIcon, Users, Coins, Check, Trash2, RotateCcw, ArrowLeft } from 'lucide-react'

export default function RoomDetail() {
  const { t } = useTranslation()
  const { roomId } = useParams<{ roomId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  
  // React Query hooks
  const { data, isLoading, error } = useRoomData(roomId, user?.id)
  
  // Set up real-time synchronization for this room
  useRealtimeSync({ 
    roomId: roomId ? parseInt(roomId) : undefined, 
    enabled: !!roomId 
  })
  const createParticipantMutation = useCreateParticipant()
  const createGroupMutation = useCreateGroup()
  const regenerateTokenMutation = useRegenerateToken()
  const deleteParticipantMutation = useDeleteParticipant()
  
  // Local state for forms
  const [newParticipantName, setNewParticipantName] = useState('')
  const [newGroupName, setNewGroupName] = useState('')
  const [selectedGroupId, setSelectedGroupId] = useState<string>('none')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [groupDialogOpen, setGroupDialogOpen] = useState(false)
  const [copiedToken, setCopiedToken] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<number | null>(null)
  const [editingGroupId, setEditingGroupId] = useState<number | null>(null)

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

  const createGroup = async () => {
    if (!roomId || !newGroupName.trim()) return

    try {
      await createGroupMutation.mutateAsync({
        name: newGroupName.trim(),
        roomId: parseInt(roomId)
      })

      setNewGroupName('')
      setGroupDialogOpen(false)
    } catch (error) {
      console.error('Error creating group:', error)
    }
  }

  const createParticipant = async () => {
    if (!roomId || !newParticipantName.trim()) return

    try {
      await createParticipantMutation.mutateAsync({
        name: newParticipantName.trim(),
        roomId: parseInt(roomId),
        groupId: selectedGroupId && selectedGroupId !== 'none' ? parseInt(selectedGroupId) : null
      })

      setNewParticipantName('')
      setSelectedGroupId('none')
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

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    createParticipant()
  }

  const handleCreateGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    createGroup()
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

  const totalExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0)
  const groupCount = groups.length

  // Group participants by group
  const groupedParticipants = groups.map(group => ({
    group,
    participants: participants.filter(p => p.group_id === group.id)
  }))
  const ungroupedParticipants = participants.filter(p => !p.group_id)

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/')}
          className="h-8 w-8 p-0"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{room.name}</h1>
          <p className="text-sm text-muted-foreground">
            Created {new Date(room.created_at).toLocaleDateString()}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 mb-6">
        <Card>
          <CardContent className="p-4 text-center">
            <Users className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
            <div className="text-xs font-medium text-muted-foreground mb-1">{t('admin.roomDetail.stats.groups')}</div>
            <div className="text-lg font-bold">{groupCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Users className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
            <div className="text-xs font-medium text-muted-foreground mb-1">{t('admin.roomDetail.stats.participants')}</div>
            <div className="text-lg font-bold">{participants.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Coins className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
            <div className="text-xs font-medium text-muted-foreground mb-1">{t('admin.roomDetail.stats.expenses')}</div>
            <div className="text-lg font-bold">
              {expenses.length === 0 ? (
                t('admin.roomDetail.stats.noExpenses')
              ) : (
                `${t('admin.roomDetail.stats.currency')}${totalExpenses.toFixed(2)}`
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2 mb-6">
        <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
          <Button onClick={() => setGroupDialogOpen(true)} size="sm">
            <Plus className="h-4 w-4 mr-2" />
            {t('admin.roomDetail.actions.createGroup')}
          </Button>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('admin.roomDetail.group.title')}</DialogTitle>
              <DialogDescription>
                {t('admin.roomDetail.group.description')}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateGroupSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="groupName">{t('admin.roomDetail.group.name')}</Label>
                <Input
                  id="groupName"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder={t('admin.roomDetail.group.namePlaceholder')}
                  required
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setGroupDialogOpen(false)}
                >
                  {t('admin.roomDetail.group.cancel')}
                </Button>
                <Button type="submit" disabled={createGroupMutation.isPending}>
                  {createGroupMutation.isPending ? t('admin.roomDetail.group.creating') : t('admin.roomDetail.actions.createGroup')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <Button onClick={() => setDialogOpen(true)} size="sm" variant="secondary">
            <Plus className="h-4 w-4 mr-2" />
            {t('admin.roomDetail.actions.addParticipant')}
          </Button>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('admin.roomDetail.participant.title')}</DialogTitle>
              <DialogDescription>
                {t('admin.roomDetail.participant.description')}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="participantName">{t('admin.roomDetail.participant.name')}</Label>
                <Input
                  id="participantName"
                  value={newParticipantName}
                  onChange={(e) => setNewParticipantName(e.target.value)}
                  placeholder={t('admin.roomDetail.participant.namePlaceholder')}
                  required
                />
              </div>
              <div>
                <Label htmlFor="groupSelect">{t('admin.roomDetail.participant.groupSelect')}</Label>
                <Select value={selectedGroupId} onValueChange={setSelectedGroupId}>
                  <SelectTrigger>
                    <SelectValue placeholder={t('admin.roomDetail.participant.groupSelect')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t('admin.roomDetail.participant.noGroup')}</SelectItem>
                    {groups.map((group) => (
                      <SelectItem key={group.id} value={group.id.toString()}>
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end space-x-2">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setDialogOpen(false)}
                >
                  {t('admin.roomDetail.participant.cancel')}
                </Button>
                <Button type="submit" disabled={createParticipantMutation.isPending}>
                  {createParticipantMutation.isPending ? t('admin.roomDetail.participant.adding') : t('admin.roomDetail.actions.addParticipant')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Groups & Participants */}
      <div className="space-y-6">
        {participants.length === 0 && groupedParticipants.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <Users className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">{t('admin.roomDetail.empty.title')}</h3>
              <p className="text-muted-foreground mb-4">
                {t('admin.roomDetail.empty.description')}
              </p>
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                {t('admin.roomDetail.empty.action')}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Grouped participants */}
            {groupedParticipants.map(({ group, participants }) => (
              <Card key={group.id}>
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <CardTitle className="text-base font-semibold">{group.name}</CardTitle>
                  <button
                    className="text-xs underline hover:text-primary/80 px-2 py-1"
                    onClick={() => setEditingGroupId(editingGroupId === group.id ? null : group.id)}
                  >
                    {editingGroupId === group.id ? t('admin.roomDetail.group.done') : t('admin.roomDetail.group.edit')}
                  </button>
                </CardHeader>
                <CardContent className="py-2">
                  {participants.length === 0 ? (
                    <div className="text-center text-sm text-muted-foreground py-4">
                      {t('admin.roomDetail.empty.description')}
                    </div>
                  ) : (
                    <div className="flex flex-col divide-y divide-muted">
                      {participants.map((participant) => (
                        <div key={participant.id} className="flex items-center justify-between py-2">
                          <div className="flex-1 min-w-0">
                            <span className="font-medium truncate leading-tight block">{participant.name}</span>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="font-mono text-xs bg-muted px-2 py-0.5 rounded">{participant.access_token}</span>
                              <span className={`text-xs font-semibold ${participant.token_used ? 'text-destructive' : 'text-accent-foreground'}`}>
                                {participant.token_used ? t('admin.roomDetail.participant.tokenStatus.used') : t('admin.roomDetail.participant.tokenStatus.available')}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8"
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
                              className="h-8 w-8"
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
                                className="h-8 w-8"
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
                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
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
              <Card>
                <CardHeader>
                  <CardTitle className="text-base font-semibold">{t('admin.roomDetail.participants.individual')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col divide-y divide-muted">
                    {ungroupedParticipants.map((participant) => (
                      <div key={participant.id} className="flex items-center justify-between py-2">
                        <div className="flex-1 min-w-0">
                          <span className="font-medium truncate leading-tight block">{participant.name}</span>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="font-mono text-xs bg-muted px-2 py-0.5 rounded">{participant.access_token}</span>
                            <span className={`text-xs font-semibold ${participant.token_used ? 'text-destructive' : 'text-accent-foreground'}`}>
                              {participant.token_used ? t('admin.roomDetail.participant.tokenStatus.used') : t('admin.roomDetail.participant.tokenStatus.available')}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8"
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
                            className="h-8 w-8"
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
                              className="h-8 w-8"
                              onClick={() => regenerateToken(participant.id)}
                              aria-label={t('admin.roomDetail.participants.actions.regenerateToken')}
                            >
                              <RotateCcw className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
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
          </>
        )}
      </div>

      {/* Expenses */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-4">
          {t('admin.roomDetail.expenses.title')} 
          <span className="text-muted-foreground text-base font-normal">
            {t('admin.roomDetail.expenses.count', { count: expenses.length })}
          </span>
        </h2>
        {expenses.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            {t('admin.roomDetail.expenses.empty')}
          </div>
        ) : (
          <div className="divide-y divide-muted border rounded-lg bg-white">
            {expenses.map((expense, idx) => (
              <div key={expense.id} className={"flex items-center justify-between px-4 py-4 " + (idx === 0 ? '' : '')}>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold">{expense.description}</h3>
                    <span className="text-xs px-2 py-1 rounded-full bg-secondary text-secondary-foreground">
                      {t(`admin.roomDetail.expenses.splitTypes.${expense.split_type}`)}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {t('admin.roomDetail.expenses.paidBy', { name: expense.participants?.name || '' })} • {t('admin.roomDetail.expenses.date', { date: new Date(expense.created_at).toLocaleDateString() })}
                  </p>
                </div>
                <div className="text-lg font-semibold">
                  {t('admin.roomDetail.stats.currency')}{expense.amount.toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
} 