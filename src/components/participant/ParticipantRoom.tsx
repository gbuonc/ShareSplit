import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { useParticipantRoom, useParticipantExpenses, useGroupBalanceData, useEntityExpensesWithSplitTypes } from '@/hooks/useParticipantData'
import { useAddExpense, useUpdateExpense, useDeleteExpense } from '@/hooks/useMutations'
import { useRealtimeSync } from '@/hooks/useRealtimeSync'
import { SyncIndicator } from '@/components/ui/SyncIndicator'
import { InstallDrawer } from '@/components/ui/install-drawer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Header } from '@/components/ui/header'
import { Plus, Coins, Users, Receipt, Edit2 } from 'lucide-react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export default function ParticipantRoom() {
  // Get participant context
  const { participantId, roomId, participantName, accessToken, clearParticipant, addAccessedRoom } = useParticipant()
  const navigate = useNavigate()

  // All hooks called unconditionally at the top
  const roomQuery = useParticipantRoom(roomId ?? undefined)
  const expensesQuery = useParticipantExpenses(roomId ?? undefined)
  const balanceQuery = useGroupBalanceData(accessToken ?? undefined)
  const entityQuery = useEntityExpensesWithSplitTypes(accessToken ?? undefined)
  const addMutation = useAddExpense()
  const updateMutation = useUpdateExpense()
  const deleteMutation = useDeleteExpense()
  
  // Set up real-time synchronization
  useRealtimeSync({ 
    roomId: roomId ?? undefined, 
    enabled: !!roomId 
  })

  // Simple state
  const [newDescription, setNewDescription] = useState('')
  const [newAmount, setNewAmount] = useState('')
  const [newSplitType, setNewSplitType] = useState('by_participants')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editDescription, setEditDescription] = useState('')
  const [editAmount, setEditAmount] = useState('')
  const [editSplitType, setEditSplitType] = useState('by_participants')

  // Simple data extraction
  const room = roomQuery.data
  const expenses = expensesQuery.data || []
  const groupBalanceData = balanceQuery.data
  const entityExpenses = entityQuery.data || []
  const isLoading = roomQuery.isLoading || expensesQuery.isLoading || balanceQuery.isLoading || entityQuery.isLoading

  // Single useEffect for redirect
  useEffect(() => {
    if (!participantId || !roomId || !accessToken) {
      navigate('/')
    }
  }, [participantId, roomId, accessToken, navigate])

  // Update room name in localStorage when fresh room data is available
  useEffect(() => {
    if (room && participantId && roomId && participantName && accessToken) {
      // Update the room name in localStorage with fresh data from database
      addAccessedRoom(roomId, room.name, participantId, participantName, accessToken)
    }
  }, [room, participantId, roomId, participantName, accessToken, addAccessedRoom])

  // Simple functions
  const addExpense = async () => {
    if (!participantId || !roomId || !newDescription.trim() || !newAmount.trim()) return
    
    const amount = parseFloat(newAmount)
    if (isNaN(amount) || amount <= 0) return

    try {
      await addMutation.mutateAsync({
        description: newDescription.trim(),
        amount,
        roomId,
        participantId,
        splitType: newSplitType
      })
      setNewDescription('')
      setNewAmount('')
      setNewSplitType('by_participants')
      setDialogOpen(false)
    } catch (error) {
      console.error('Error:', error)
    }
  }

  const startEdit = (expense: { id: number; description: string; amount: number; split_type?: string }) => {
    setEditingId(expense.id)
    setEditDescription(expense.description)
    setEditAmount(expense.amount.toString())
    setEditSplitType(expense.split_type || 'by_participants')
    setEditDialogOpen(true)
  }

  const editExpense = async () => {
    if (!participantId || !editingId || !editDescription.trim() || !editAmount.trim()) return
    
    const amount = parseFloat(editAmount)
    if (isNaN(amount) || amount <= 0) return

    try {
      await updateMutation.mutateAsync({
        id: editingId,
        description: editDescription.trim(),
        amount,
        splitType: editSplitType,
        participantId
      })
      setEditingId(null)
      setEditDescription('')
      setEditAmount('')
      setEditSplitType('by_participants')
      setEditDialogOpen(false)
    } catch (error) {
      console.error('Error:', error)
      alert('Failed to update expense')
    }
  }

  const deleteExpense = async (expenseId: number) => {
    if (!participantId) return
    try {
      await deleteMutation.mutateAsync({ id: expenseId, participantId })
    } catch (error) {
      console.error('Error:', error)
      alert('Failed to delete expense')
    }
  }

  // Simple balance calculation
  const calculateBalance = () => {
    if (!groupBalanceData || !entityExpenses.length) {
      return { 
        entityName: 'Unknown', 
        totalSpent: 0, 
        fairShare: 0, 
        balance: 0, 
        entityType: 'individual' as const, 
        memberNames: [] as string[] 
      }
    }

    const myEntity = entityExpenses.find(entity => {
      if (groupBalanceData.participant_group_id) {
        return entity.entity_id === `group_${groupBalanceData.participant_group_id}`
      } else {
        return entity.entity_id === `individual_${groupBalanceData.participant_id}`
      }
    })

    if (!myEntity) {
      return { 
        entityName: 'Unknown', 
        totalSpent: 0, 
        fairShare: 0, 
        balance: 0, 
        entityType: 'individual' as const, 
        memberNames: [] as string[] 
      }
    }

    const fairShareByGroups = Number(groupBalanceData.fair_share_by_groups) || 0
    const fairShareByParticipants = (Number(groupBalanceData.fair_share_by_participants) || 0) * myEntity.member_count
    const totalFairShare = fairShareByGroups + fairShareByParticipants
    const totalSpent = (Number(myEntity.total_spent_by_groups) || 0) + (Number(myEntity.total_spent_by_participants) || 0)
    const balance = totalSpent - totalFairShare

    return {
      entityName: myEntity.entity_name,
      totalSpent,
      fairShare: totalFairShare,
      balance,
      entityType: myEntity.entity_type,
      memberNames: myEntity.member_names
    }
  }

  const myBalance = calculateBalance()
  const totalRoomExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0)

  const formatCurrency = (amount: number) => {
    return amount.toFixed(2)
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  if (!room || !groupBalanceData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Room not found</p>
        <Button onClick={async () => { await clearParticipant(); navigate('/rooms') }}>
          Go Home
        </Button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <Header showParticipantInfo={true} />
      
      {/* Room Info Section */}
      <div className="border-b bg-muted/30">
        <div className="container mx-auto px-4 py-4">
          <div className="text-center space-y-1">
            <div className="flex items-center justify-center gap-3">
              <h1 className="text-2xl font-bold">{room.name}</h1>
            </div>
            {groupBalanceData.group_name && (
              <p className="text-sm text-muted-foreground">
                Member of: {groupBalanceData.group_name}
              </p>
            )}
            <div className="flex justify-center">
              <SyncIndicator className="text-xs" />
            </div>
          </div>
        </div>
      </div>

      <main className="container mx-auto px-4 py-6 pb-24 space-y-6">
        {/* Compact Summary Row */}
        <div className="flex w-full items-stretch justify-between bg-white rounded-lg border divide-x divide-muted mb-6">
          <div className="flex-1 flex flex-col items-center justify-center px-2 py-3">
            <div className="flex items-center gap-2 mb-1">
              <Coins className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-medium">Total Expenses</span>
            </div>
            <div className="text-lg font-bold">{formatCurrency(totalRoomExpenses)}</div>
            <div className="text-[10px] text-muted-foreground">
              Split among {groupBalanceData.total_entities} {groupBalanceData.total_entities === 1 ? 'entity' : 'entities'} 
              and {groupBalanceData.total_participants} {groupBalanceData.total_participants === 1 ? 'participant' : 'participants'}
            </div>
          </div>
          <div className="flex-1 flex flex-col items-center justify-center px-2 py-3">
            <div className="flex items-center gap-2 mb-1">
              <Receipt className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-medium">Your {myBalance.entityType === 'group' ? 'Group' : ''} Contribution</span>
            </div>
            <div className="text-lg font-bold">{formatCurrency(myBalance.totalSpent)}</div>
            {myBalance.entityType === 'group' && myBalance.memberNames && myBalance.memberNames.length > 1 && (
              <div className="text-[10px] text-muted-foreground">
                {myBalance.memberNames.join(', ')}
              </div>
            )}
          </div>
          <div className="flex-1 flex flex-col items-center justify-center px-2 py-3">
            <div className="flex items-center gap-2 mb-1">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-medium">Your {myBalance.entityType === 'group' ? 'Group' : ''} Balance</span>
            </div>
            <div className={`text-lg font-bold ${myBalance.balance >= 0 ? 'text-accent-foreground' : 'text-destructive'}`}>
              {myBalance.balance >= 0 ? '+' : ''}{formatCurrency(myBalance.balance)}
            </div>
            <div className="text-[10px] text-muted-foreground">
              Fair share: {formatCurrency(myBalance.fairShare)}
            </div>
            <div className="text-[10px] text-muted-foreground">
              {myBalance.balance >= 0 ? `${myBalance.entityName} is owed money` : `${myBalance.entityName} owes money`}
            </div>
          </div>
        </div>

        {/* Entity Balances Summary */}
        {entityExpenses.length > 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Balance Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {entityExpenses.map((entity) => {
                const fairShareByGroups = Number(groupBalanceData.fair_share_by_groups) || 0
                const fairShareByParticipants = (Number(groupBalanceData.fair_share_by_participants) || 0) * entity.member_count
                const totalFairShare = fairShareByGroups + fairShareByParticipants
                const totalSpent = (Number(entity.total_spent_by_groups) || 0) + (Number(entity.total_spent_by_participants) || 0)
                const balance = totalSpent - totalFairShare
                
                return (
                  <div 
                    key={entity.entity_id} 
                    className={`flex items-center justify-between p-3 border rounded-lg`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium">{entity.entity_name}</h3>
                        <span className={`text-xs px-2 py-1 rounded-full  text-secondary-foreground 
                          ${
                            entity.entity_id.includes(String(participantId)) || 
                            (groupBalanceData.participant_group_id && entity.entity_id === `group_${groupBalanceData.participant_group_id}`)
                              ? 'bg-accent' 
                              : 'bg-secondary'
                          }`}>
                          {entity.entity_type === 'group' && groupBalanceData.participant_group_id && entity.entity_id === `group_${groupBalanceData.participant_group_id}`
                            ? 'Your Group'
                            : entity.entity_type}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Spent: {formatCurrency(totalSpent)} • 
                        Fair share: {formatCurrency(totalFairShare)}
                      </p>
                      {entity.entity_type === 'group' && entity.member_names.length > 1 && (
                        <p className="text-xs text-muted-foreground">
                          Members: {entity.member_names.join(', ')} ({entity.member_count})
                        </p>
                      )}
                    </div>
                    <div className={`text-right ${balance >= 0 ? 'text-accent-foreground' : 'text-destructive'}`}>
                      <div className="font-semibold">
                        {balance >= 0 ? '+' : ''}{formatCurrency(balance)}
                      </div>
                      <div className="text-xs">
                        {balance >= 0 ? 'owed' : 'owes'}
                              </div>
      </div>

    </div>
  )
})}
            </CardContent>
          </Card>
        )}

        {/* Expenses List */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Expenses ({expenses.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {expenses.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">No expenses yet</p>
            ) : (
              <div className="space-y-2">
                {expenses.map((expense, idx) => (
                  <div key={expense.id}>
                    <div className="flex items-center justify-between px-2 py-2">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold text-base">{expense.description}</h3>
                          <span className="text-xs px-2 py-1 rounded-full bg-secondary text-secondary-foreground">
                            {expense.split_type === 'by_participants' ? 'Per Person' : 'Per Group'}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Paid by {expense.participants?.name} • {new Date(expense.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-lg">{formatCurrency(expense.amount)}</span>
                        {expense.paid_by_participant_id === participantId && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={() => startEdit(expense)}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                    {idx < expenses.length - 1 && <hr className="border-t border-muted" />}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Edit Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Expense</DialogTitle>
              <DialogDescription>Update the details of your expense.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-description">Description</Label>
                <Input
                  id="edit-description"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Enter expense description"
                />
              </div>
              <div>
                <Label htmlFor="edit-amount">Amount</Label>
                <Input
                  id="edit-amount"
                  type="number"
                  step="0.01"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label>Split Method</Label>
                <ToggleGroup
                  type="single"
                  value={editSplitType}
                  onValueChange={(value) => value && setEditSplitType(value as 'by_groups' | 'by_participants')}
                  className="mt-2 grid w-full grid-cols-2"
                >
                  <ToggleGroupItem value="by_groups" aria-label="Per Group">
                    Per Group
                  </ToggleGroupItem>
                  <ToggleGroupItem value="by_participants" aria-label="Per Person">
                    Per Person
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
              <div className="flex justify-between">
                <Button
                  variant="destructive"
                  onClick={() => {
                    if (editingId && confirm('Are you sure you want to delete this expense?')) {
                      deleteExpense(editingId)
                      setEditDialogOpen(false)
                    }
                  }}
                >
                  Delete
                </Button>
                <div className="flex space-x-2">
                  <Button variant="ghost" onClick={() => setEditDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={editExpense} disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? 'Updating...' : 'Update'}
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </main>

      {/* Fixed Footer with Add Expense Button */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t shadow-lg p-4">
        <div className="container mx-auto max-w-md">
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="w-full">
                <Plus className="mr-2 h-5 w-5" />
                Add Expense
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Expense</DialogTitle>
                <DialogDescription>Enter the details of your expense.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="description">Description</Label>
                  <Input
                    id="description"
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Enter expense description"
                  />
                </div>
                <div>
                  <Label htmlFor="amount">Amount</Label>
                  <Input
                    id="amount"
                    type="number"
                    step="0.01"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <Label>Split Method</Label>
                  <ToggleGroup
                    type="single"
                    value={newSplitType}
                    onValueChange={(value) => value && setNewSplitType(value as 'by_groups' | 'by_participants')}
                    className="mt-2 grid w-full grid-cols-2"
                  >
                    <ToggleGroupItem value="by_groups" aria-label="Per Group">
                      Per Group
                    </ToggleGroupItem>
                    <ToggleGroupItem value="by_participants" aria-label="Per Person">
                      Per Person
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>
                <div className="flex justify-end space-x-2">
                  <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={addExpense} disabled={addMutation.isPending}>
                    {addMutation.isPending ? 'Adding...' : 'Add Expense'}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      
      {/* Install PWA drawer - appears after 3 seconds for first-time users */}
      <InstallDrawer delay={3000} showOncePerSession={true} />
    </div>
  )
} 