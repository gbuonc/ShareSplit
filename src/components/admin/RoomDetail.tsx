import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useRoomData } from '@/hooks/useRoomData'
import { useCreateParticipant, useCreateGroup, useAssignParticipantToGroup, useRegenerateToken } from '@/hooks/useMutations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Plus, Copy, Users, DollarSign, UserPlus, RotateCcw, Check } from 'lucide-react'

interface Participant {
  id: number
  name: string
  access_token: string
  token_used: boolean
  created_at: string
  group_id: number | null
  groups?: { name: string } | null
}

export default function RoomDetail() {
  const { roomId } = useParams<{ roomId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  
  // React Query hooks
  const { data, isLoading, error } = useRoomData(roomId, user?.id)
  const createParticipantMutation = useCreateParticipant()
  const createGroupMutation = useCreateGroup()
  const assignParticipantMutation = useAssignParticipantToGroup()
  const regenerateTokenMutation = useRegenerateToken()
  
  // Local state for forms
  const [newParticipantName, setNewParticipantName] = useState('')
  const [newGroupName, setNewGroupName] = useState('')
  const [selectedGroupId, setSelectedGroupId] = useState<string>('none')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [groupDialogOpen, setGroupDialogOpen] = useState(false)
  const [assignDialogOpen, setAssignDialogOpen] = useState(false)
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null)
  const [copiedToken, setCopiedToken] = useState<string | null>(null)

  // Debug logging
  console.log('[RoomDetail] roomId:', roomId, 'data:', data, 'error:', error, 'isLoading:', isLoading)

  useEffect(() => {
    if (!isLoading && (error || !data)) {
      navigate('/admin');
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

  const assignParticipantToGroup = async (participantId: number, groupId: number | null) => {
    try {
      await assignParticipantMutation.mutateAsync({
        participantId,
        groupId
      })
    } catch (error) {
      console.error('Error assigning participant to group:', error)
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
      setCopiedToken(token)
      // Clear the feedback after 2 seconds
      setTimeout(() => setCopiedToken(null), 2000)
    } catch (error) {
      console.error('Failed to copy link:', error)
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

  const handleAssignToGroup = (participant: Participant) => {
    setSelectedParticipant(participant)
    setAssignDialogOpen(true)
  }

  const handleAssignSubmit = (newGroupId: string) => {
    if (selectedParticipant) {
      const groupId = newGroupId === 'none' ? null : parseInt(newGroupId)
      assignParticipantToGroup(selectedParticipant.id, groupId)
      setAssignDialogOpen(false)
      setSelectedParticipant(null)
    }
  }

  const totalExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0)
  const groupCount = groups.length
  const individualParticipants = participants.filter(p => !p.group_id)

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => navigate('/admin')}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Dashboard
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{room.name}</h1>
          <p className="text-muted-foreground">
            Created {new Date(room.created_at).toLocaleDateString()}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Groups</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{groupCount}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Participants</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{participants.length}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Expenses</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalExpenses.toFixed(2)}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expenses Count</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{expenses.length}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="groups" className="space-y-4">
        <TabsList>
          <TabsTrigger value="groups">Groups</TabsTrigger>
          <TabsTrigger value="participants">Participants</TabsTrigger>
          <TabsTrigger value="expenses">Expenses</TabsTrigger>
        </TabsList>
        
        <TabsContent value="groups" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Groups</h2>
            <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
              <DialogTrigger asChild>
                <Button>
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
                      variant="outline" 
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
          </div>

          <div className="grid gap-4">
            {groups.map((group) => {
              const groupParticipants = participants.filter(p => p.group_id === group.id)
              const groupExpenses = expenses
                .filter(e => groupParticipants.some(p => p.id === e.paid_by_participant_id))
                .reduce((sum, e) => sum + e.amount, 0)
              
              return (
                <Card key={group.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="font-semibold">{group.name}</h3>
                        <p className="text-sm text-muted-foreground">
                          {groupParticipants.length} members • ${groupExpenses.toFixed(2)} spent
                        </p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-sm font-medium">Members:</h4>
                      {groupParticipants.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No members yet</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {groupParticipants.map((participant) => (
                            <span 
                              key={participant.id} 
                              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary"
                            >
                              {participant.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
            
            {individualParticipants.length > 0 && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-semibold">Individual Participants</h3>
                      <p className="text-sm text-muted-foreground">
                        {individualParticipants.length} individuals • ${
                          expenses
                            .filter(e => individualParticipants.some(p => p.id === e.paid_by_participant_id))
                            .reduce((sum, e) => sum + e.amount, 0)
                            .toFixed(2)
                        } spent
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium">Members:</h4>
                    <div className="flex flex-wrap gap-2">
                      {individualParticipants.map((participant) => (
                        <span 
                          key={participant.id} 
                          className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-secondary text-secondary-foreground"
                        >
                          {participant.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
        
        <TabsContent value="participants" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Participants</h2>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button>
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
                      variant="outline" 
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

          {/* Assignment Dialog */}
          <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Assign to Group</DialogTitle>
                <DialogDescription>
                  Change group assignment for {selectedParticipant?.name}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-3">
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => handleAssignSubmit('none')}
                  >
                    Individual (no group)
                  </Button>
                  {groups.map((group) => (
                    <Button
                      key={group.id}
                      variant="outline"
                      className="w-full justify-start"
                      onClick={() => handleAssignSubmit(group.id.toString())}
                    >
                      {group.name}
                    </Button>
                  ))}
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <div className="grid gap-4">
            {participants.map((participant) => (
              <Card key={participant.id}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold">{participant.name}</h3>
                        {participant.groups && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary">
                            {participant.groups.name}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {participant.token_used ? (
                          <span className="text-orange-600">Access link used</span>
                        ) : (
                          <span className="text-green-600">Access link available</span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleAssignToGroup(participant)}
                      >
                        <UserPlus className="mr-2 h-4 w-4" />
                        Assign
                      </Button>
                      
                      {participant.token_used ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => regenerateToken(participant.id)}
                          disabled={regenerateTokenMutation.isPending}
                        >
                          <RotateCcw className="mr-2 h-4 w-4" />
                          {regenerateTokenMutation.isPending ? 'Generating...' : 'New Link'}
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyAccessLink(participant.access_token)}
                          className={copiedToken === participant.access_token ? 'bg-green-50 border-green-200' : ''}
                        >
                          {copiedToken === participant.access_token ? (
                            <>
                              <Check className="mr-2 h-4 w-4 text-green-600" />
                              <span className="text-green-600">Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="mr-2 h-4 w-4" />
                              Copy Link
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
        
        <TabsContent value="expenses" className="space-y-4">
          <h2 className="text-xl font-semibold">Expenses</h2>
          
          <div className="grid gap-4">
            {expenses.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center">
                  <p className="text-muted-foreground">No expenses yet</p>
                </CardContent>
              </Card>
            ) : (
              expenses.map((expense) => (
                <Card key={expense.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold">{expense.description}</h3>
                        <p className="text-sm text-muted-foreground">
                          Paid by {expense.participants?.name} • {new Date(expense.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-lg font-semibold">
                        ${expense.amount.toFixed(2)}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
} 