import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useRoomData } from '@/hooks/useRoomData'
import { useRealtimeSync } from '@/hooks/useRealtimeSync'
import { useCreateParticipant, useCreateGroup, useRegenerateToken, useDeleteParticipant, useDeleteGroup } from '@/hooks/useMutations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Copy, Link as LinkIcon, Users, Coins, Check, Trash2, RotateCcw, ArrowLeft } from 'lucide-react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { handleNavigation } from '@/lib/utils'

function Tooltip({ label, children }: { label: string, children: React.ReactNode }) {
  return (
    <TooltipPrimitive.Provider delayDuration={200}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content side="top" className="z-50 rounded bg-black px-2 py-1 text-xs text-white shadow-lg">
            {label}
            <TooltipPrimitive.Arrow className="fill-black" />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}

export default function RoomDetail() {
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
  const deleteGroupMutation = useDeleteGroup()
  
  // Local state for forms
  const [newParticipantName, setNewParticipantName] = useState('')
  const [newGroupName, setNewGroupName] = useState('')
  const [selectedGroupId, setSelectedGroupId] = useState<string>('none')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [groupDialogOpen, setGroupDialogOpen] = useState(false)
  const [copiedToken, setCopiedToken] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<number | null>(null)
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null)
  const [editingGroupId, setEditingGroupId] = useState<number | null>(null)
  const [confirmRemoveGroupId, setConfirmRemoveGroupId] = useState<number | null>(null)



  useEffect(() => {
    if (!isLoading && (error || !data)) {
      handleNavigation('/admin', navigate)
    }
  }, [isLoading, error, data, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg">Loading room data...</div>
      </div>
    )
  }

  if (error || !data) {
    return null;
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
    const link = `${window.location.origin}/access/${token}`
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

  // Remove participant
  const removeParticipant = async (participantId: number) => {
    setRemovingId(participantId);
    deleteParticipantMutation.mutate(
      { participantId, roomId: room.id.toString() },
      {
        onSettled: () => setRemovingId(null),
        onError: (error) => {
          alert('Failed to remove participant.');
          console.error('Error removing participant:', error);
        },
      }
    );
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
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleNavigation('/admin', navigate)}
              className="h-8 w-8 p-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-2xl font-bold tracking-tight">{room.name}</h1>
          </div>
          <p className="text-muted-foreground ml-11">
            Created {new Date(room.created_at).toLocaleDateString()}
          </p>
        </div>
        
      </div>

      {/* Compact Summary Row */}
      <div className="flex w-full items-stretch justify-between bg-white rounded-lg border divide-x divide-muted mb-6">
        <div className="flex-1 flex flex-col items-center justify-center px-2 py-3">
          <div className="flex items-center gap-2 mb-1">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs font-medium">Groups</span>
          </div>
          <div className="text-lg font-bold">{groupCount}</div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center px-2 py-3">
          <div className="flex items-center gap-2 mb-1">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs font-medium">Participants</span>
          </div>
          <div className="text-lg font-bold">{participants.length}</div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center px-2 py-3">
          <div className="flex items-center gap-2 mb-1">
                            <Coins className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs font-medium">Total Expenses</span>
          </div>
          <div className="text-lg font-bold">${totalExpenses.toFixed(2)}</div>
        </div>
      </div>
      <div className="flex gap-2">
          <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Create Group
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Group</DialogTitle>
                <DialogDescription>
                  Create a group to organize participants for balance calculations.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateGroupSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="groupName">Group Name</Label>
                  <Input
                    id="groupName"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="e.g., Couple A, Roommates"
                    required
                  />
                </div>
                <div className="flex justify-end space-x-2">
                  <Button 
                    type="button" 
                    variant="ghost" 
                    onClick={() => setGroupDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createGroupMutation.isPending}>
                    {createGroupMutation.isPending ? 'Creating...' : 'Create Group'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="secondary">
                <Plus className="mr-2 h-4 w-4" />
                Add Participant
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Participant</DialogTitle>
                <DialogDescription>
                  Add a new participant to this room.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="participantName">Participant Name</Label>
                  <Input
                    id="participantName"
                    value={newParticipantName}
                    onChange={(e) => setNewParticipantName(e.target.value)}
                    placeholder="e.g., John Doe"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="groupSelect">Assign to Group (optional)</Label>
                  <Select value={selectedGroupId} onValueChange={setSelectedGroupId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a group or leave as individual" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Individual (no group)</SelectItem>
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
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createParticipantMutation.isPending}>
                    {createParticipantMutation.isPending ? 'Adding...' : 'Add Participant'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

      {/* Main two-column layout */}
      <div className="grid gap-8 md:grid-cols-2">
        {/* Left: Groups & Participants */}
        <div>
          <div className="flex items-center mb-4">
            <h2 className="text-xl font-semibold">Groups & Participants</h2>
          </div>

          {participants.length === 0 && groupedParticipants.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">No participants yet</div>
          ) : (
            <>
              {/* Grouped participants */}
              <div className="space-y-6">
                {groupedParticipants.map(({ group, participants }) => (
                  <Card key={group.id} className="mb-2">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                      <CardTitle className="text-base font-semibold">{group.name}</CardTitle>
                      <button
                        className="text-xs underline hover:text-primary/80 px-2 py-1"
                        onClick={() => setEditingGroupId(editingGroupId === group.id ? null : group.id)}
                      >
                        {editingGroupId === group.id ? 'Done' : 'Edit'}
                      </button>
                    </CardHeader>
                    <CardContent className="py-2">
                      {participants.length === 0 ? (
                        <p className="text-sm text-muted-foreground mb-2">No members yet</p>
                      ) : (
                        <div className="flex flex-col divide-y divide-muted">
                          {participants.map((participant) => (
                            <div key={participant.id} className="flex items-center justify-between py-2">
                              <div className="flex items-center w-full">
                                <div className="flex-1 min-w-0">
                                  <span className="font-medium truncate leading-tight block">{participant.name}</span>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="font-mono text-xs bg-muted px-2 py-0.5 rounded">{participant.access_token}</span>
                                    <span className={`text-xs font-semibold ${participant.token_used ? 'text-destructive' : 'text-accent-foreground'}`}>{participant.token_used ? 'Used' : 'Available'}</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 ml-4">
                                  {participant.token_used ? (
                                    <Tooltip label="New Link">
                                      <Button
                                        variant="outline"
                                        size="icon"
                                        onClick={() => regenerateToken(participant.id)}
                                        disabled={regenerateTokenMutation.isPending}
                                      >
                                        <RotateCcw className="size-4" />
                                        <span className="sr-only">New Link</span>
                                      </Button>
                                    </Tooltip>
                                  ) : (
                                    <>
                                      <Tooltip label="Copy Link">
                                        <Button
                                          variant="outline"
                                          size="icon"
                                          onClick={() => copyAccessLink(participant.access_token)}
                                          className={copiedToken === 'link-' + participant.access_token ? 'bg-accent' : ''}
                                        >
                                          {copiedToken === 'link-' + participant.access_token ? <Check className="size-4 bg-accent" /> : <LinkIcon className="size-4" />}
                                          <span className="sr-only">Copy Link</span>
                                        </Button>
                                      </Tooltip>
                                      <Tooltip label="Copy Code">
                                        <Button
                                          variant="outline"
                                          size="icon"
                                          onClick={() => copyToken(participant.access_token)}
                                          className={copiedToken === 'token-' + participant.access_token ? 'bg-accent' : ''}
                                        >
                                          {copiedToken === 'token-' + participant.access_token ? <Check className="size-4 bg-accent" /> : <Copy className="size-4" />}
                                          <span className="sr-only">Copy Code</span>
                                        </Button>
                                      </Tooltip>
                                    </>
                                  )}
                                  {editingGroupId === group.id && (
                                    <Tooltip label="Remove">
                                      <Dialog open={confirmRemoveId === participant.id} onOpenChange={open => setConfirmRemoveId(open ? participant.id : null)}>
                                        <DialogTrigger asChild>
                                          <Button
                                            variant="outline"
                                            size="icon"
                                            onClick={() => setConfirmRemoveId(participant.id)}
                                            disabled={removingId === participant.id}
                                            className="hover:bg-red-50"
                                          >
                                            <Trash2 className="size-4 text-destructive" />
                                            <span className="sr-only">Remove</span>
                                          </Button>
                                        </DialogTrigger>
                                        <DialogContent>
                                          <DialogHeader>
                                            <DialogTitle>Remove Participant</DialogTitle>
                                            <DialogDescription>
                                              Are you sure you want to remove <span className="font-semibold">{participant.name}</span>? This cannot be undone.
                                            </DialogDescription>
                                          </DialogHeader>
                                          <div className="flex justify-end gap-2 mt-4">
                                            <Button variant="ghost" onClick={() => setConfirmRemoveId(null)}>
                                              Cancel
                                            </Button>
                                            <Button
                                              variant="destructive"
                                              onClick={() => {
                                                setConfirmRemoveId(null);
                                                removeParticipant(participant.id);
                                              }}
                                              disabled={removingId === participant.id}
                                            >
                                              Remove
                                            </Button>
                                          </div>
                                        </DialogContent>
                                      </Dialog>
                                    </Tooltip>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {editingGroupId === group.id && (
                        <div className="flex justify-end mt-4">
                          <Dialog open={confirmRemoveGroupId === group.id} onOpenChange={open => setConfirmRemoveGroupId(open ? group.id : null)}>
                            <DialogTrigger asChild>
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => setConfirmRemoveGroupId(group.id)}
                                disabled={deleteGroupMutation.isPending}
                              >
                                Remove Group
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Remove Group</DialogTitle>
                                <DialogDescription>
                                  Are you sure you want to remove the group <span className="font-semibold">{group.name}</span>? This will remove all participants from this group, but not delete them.
                                </DialogDescription>
                              </DialogHeader>
                              <div className="flex justify-end gap-2 mt-4">
                                <Button variant="ghost" onClick={() => setConfirmRemoveGroupId(null)}>
                                  Cancel
                                </Button>
                                <Button
                                  variant="destructive"
                                  onClick={() => {
                                    setConfirmRemoveGroupId(null);
                                    deleteGroupMutation.mutate({ groupId: group.id, roomId: room.id.toString() });
                                  }}
                                  disabled={deleteGroupMutation.isPending}
                                >
                                  Remove Group
                                </Button>
                              </div>
                            </DialogContent>
                          </Dialog>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}

                {/* Ungrouped participants */}
                {ungroupedParticipants.length > 0 && (
                  <Card className="mb-2">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                      <CardTitle className="text-base font-semibold">No Group</CardTitle>
                      <button
                        className="text-xs underline hover:text-primary/80 px-2 py-1"
                        onClick={() => setEditingGroupId(editingGroupId === -1 ? null : -1)}
                      >
                        {editingGroupId === -1 ? 'Done' : 'Edit'}
                      </button>
                    </CardHeader>
                    <CardContent className="py-2">
                      <div className="flex flex-col divide-y divide-muted">
                        {ungroupedParticipants.map((participant) => (
                          <div key={participant.id} className="flex items-center justify-between py-2">
                            <div className="flex items-center w-full">
                              <div className="flex-1 min-w-0">
                                <span className="font-medium truncate leading-tight block">{participant.name}</span>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="font-mono text-xs bg-muted px-2 py-0.5 rounded">{participant.access_token}</span>
                                  <span className={`text-xs font-semibold ${participant.token_used ? 'text-destructive' : 'text-accent-foreground'}`}>{participant.token_used ? 'Used' : 'Available'}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 ml-4">
                                {/* icons except remove */}
                                {participant.token_used ? (
                                  <Tooltip label="New Link">
                                    <Button
                                      variant="outline"
                                      size="icon"
                                      onClick={() => regenerateToken(participant.id)}
                                      disabled={regenerateTokenMutation.isPending}
                                    >
                                      <RotateCcw className="size-4" />
                                      <span className="sr-only">New Link</span>
                                    </Button>
                                  </Tooltip>
                                ) : (
                                  <>
                                    <Tooltip label="Copy Link">
                                      <Button
                                        variant="outline"
                                        size="icon"
                                        onClick={() => copyAccessLink(participant.access_token)}
                                      >
                                        <LinkIcon className="size-4" />
                                        <span className="sr-only">Copy Link</span>
                                      </Button>
                                    </Tooltip>
                                    <Tooltip label="Copy Code">
                                      <Button
                                        variant="outline"
                                        size="icon"
                                        onClick={() => copyToken(participant.access_token)}
                                      >
                                        {copiedToken === 'token-' + participant.access_token ? <Check className="size-4" /> : <Copy className="size-4" />}
                                        <span className="sr-only">Copy Code</span>
                                      </Button>
                                    </Tooltip>
                                  </>
                                )}
                                {/* Remove button only in edit mode */}
                                {editingGroupId === -1 && (
                                  <Tooltip label="Remove">
                                    <Dialog open={confirmRemoveId === participant.id} onOpenChange={open => setConfirmRemoveId(open ? participant.id : null)}>
                                      <DialogTrigger asChild>
                                        <Button
                                          variant="outline"
                                          size="icon"
                                          onClick={() => setConfirmRemoveId(participant.id)}
                                          disabled={removingId === participant.id}
                                          className="hover:bg-red-50"
                                        >
                                          <Trash2 className="size-4 text-destructive" />
                                          <span className="sr-only">Remove</span>
                                        </Button>
                                      </DialogTrigger>
                                      <DialogContent>
                                        <DialogHeader>
                                          <DialogTitle>Remove Participant</DialogTitle>
                                          <DialogDescription>
                                            Are you sure you want to remove <span className="font-semibold">{participant.name}</span>? This cannot be undone.
                                          </DialogDescription>
                                        </DialogHeader>
                                        <div className="flex justify-end gap-2 mt-4">
                                          <Button variant="outline" onClick={() => setConfirmRemoveId(null)}>
                                            Cancel
                                          </Button>
                                          <Button
                                            variant="destructive"
                                            onClick={() => {
                                              setConfirmRemoveId(null);
                                              removeParticipant(participant.id);
                                            }}
                                            disabled={removingId === participant.id}
                                          >
                                            Remove
                                          </Button>
                                        </div>
                                      </DialogContent>
                                    </Dialog>
                                  </Tooltip>
                                )}
                              </div>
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
        </div>

        {/* Right: Expenses */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Expenses <span className="text-muted-foreground text-base font-normal">({expenses.length})</span></h2>
          {expenses.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">No expenses yet</div>
          ) : (
            <div className="divide-y divide-muted border rounded-lg bg-white">
              {expenses.map((expense, idx) => (
                <div key={expense.id} className={"flex items-center justify-between px-4 py-4 " + (idx === 0 ? '' : '')}>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold">{expense.description}</h3>
                      <span className="text-xs px-2 py-1 rounded-full bg-secondary text-secondary-foreground">
                        {expense.split_type === 'by_participants' ? 'Per Person' : 'Per Group'}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Paid by {expense.participants?.name} • {new Date(expense.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-lg font-semibold">
                    {expense.amount.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
} 