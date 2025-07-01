import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { useParticipantRoom, useParticipantExpenses, useGroupBalanceData, useEntityExpenses } from '@/hooks/useParticipantData'
import { useAddExpense } from '@/hooks/useMutations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { InstallDrawer } from '@/components/ui/install-drawer'
import { Plus, DollarSign, Users, Receipt, ArrowLeft } from 'lucide-react'

export default function ParticipantRoom() {
  const { participantId, roomId, participantName, accessToken, clearParticipant } = useParticipant()
  const navigate = useNavigate()
  
  // React Query hooks
  const { data: room, isLoading: roomLoading } = useParticipantRoom(roomId || undefined)
  const { data: expenses = [], isLoading: expensesLoading } = useParticipantExpenses(roomId || undefined)
  const { data: groupBalanceData, isLoading: balanceLoading } = useGroupBalanceData(accessToken || undefined)
  const { data: entityExpenses = [], isLoading: entityLoading } = useEntityExpenses(accessToken || undefined)

  const addExpenseMutation = useAddExpense()
  
  // Local state for forms
  const [newExpenseDescription, setNewExpenseDescription] = useState('')
  const [newExpenseAmount, setNewExpenseAmount] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)

  // Redirect if not authenticated
  useEffect(() => {
    if (!participantId || !roomId || !accessToken) {
      navigate('/')
    }
  }, [participantId, roomId, accessToken, navigate])

  const isLoading = roomLoading || expensesLoading || balanceLoading || entityLoading

  const addExpense = async () => {
    if (!participantId || !roomId || !newExpenseDescription.trim() || !newExpenseAmount.trim()) {
      return
    }

    const amount = parseFloat(newExpenseAmount)
    if (isNaN(amount) || amount <= 0) {
      return
    }

    try {
      await addExpenseMutation.mutateAsync({
        description: newExpenseDescription.trim(),
        amount: amount,
        roomId: roomId,
        participantId: participantId
      })

      setNewExpenseDescription('')
      setNewExpenseAmount('')
      setDialogOpen(false)
    } catch (error) {
      console.error('Error adding expense:', error)
    }
  }

  // Calculate group-based balances
  const calculateMyEntityBalance = () => {
    if (!groupBalanceData || !entityExpenses.length) {
      return { entityName: 'Unknown', totalSpent: 0, fairShare: 0, balance: 0, entityType: 'individual' as const, isOwed: false, memberNames: [] }
    }

    // Find my entity (either group or individual)
    const myEntity = entityExpenses.find(entity => {
      if (groupBalanceData.participant_group_id) {
        // I'm in a group
        return entity.entity_id === `group_${groupBalanceData.participant_group_id}`
      } else {
        // I'm individual
        return entity.entity_id === `individual_${groupBalanceData.participant_id}`
      }
    })

    if (!myEntity) {
      return { entityName: 'Unknown', totalSpent: 0, fairShare: 0, balance: 0, entityType: 'individual' as const, isOwed: false, memberNames: [] }
    }

    const fairShare = groupBalanceData.fair_share_per_entity
    const balance = myEntity.total_spent - fairShare
    const isOwed = balance > 0

    return {
      entityName: myEntity.entity_name,
      totalSpent: myEntity.total_spent,
      fairShare,
      balance,
      entityType: myEntity.entity_type,
      isOwed,
      memberNames: myEntity.member_names
    }
  }

  const myEntityBalance = calculateMyEntityBalance()

  const handleLeaveRoom = () => {
    clearParticipant()
    navigate('/')
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount)
  }

  const totalRoomExpenses = expenses?.reduce((sum, expense) => sum + expense.amount, 0) || 0

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading room...</p>
        </div>
      </div>
    )
  }

  if (!room || !groupBalanceData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Room not found</p>
        <button
          className="px-4 py-2 rounded bg-destructive text-white hover:bg-destructive/80 transition"
          onClick={async () => {
            // Clear localStorage and sessionStorage
            localStorage.clear();
            sessionStorage.clear();
            // Clear all caches
            if ('caches' in window) {
              const cacheNames = await caches.keys();
              await Promise.all(cacheNames.map(name => caches.delete(name)));
            }
            // Redirect to homepage
            window.location.href = '/';
          }}
        >
          Reset App & Go Home
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold">{room.name}</h1>
              <p className="text-sm text-muted-foreground">Welcome, {participantName}</p>
              {groupBalanceData.group_name && (
                <p className="text-xs text-muted-foreground">
                  Member of: {groupBalanceData.group_name}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleLeaveRoom}>
                <ArrowLeft className="mr-1 h-4 w-4" />
                Leave Room
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        {/* Balance Summary */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Room Expenses</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(totalRoomExpenses)}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Split among {groupBalanceData.total_entities} {groupBalanceData.total_entities === 1 ? 'entity' : 'entities'}
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {myEntityBalance.entityType === 'group' ? 'Group' : 'Your'} Contribution
              </CardTitle>
              <Receipt className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(myEntityBalance.totalSpent)}</div>
              {myEntityBalance.entityType === 'group' && myEntityBalance.memberNames.length > 1 && (
                <p className="text-xs text-muted-foreground mt-1">
                  {myEntityBalance.memberNames.join(', ')}
                </p>
              )}
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {myEntityBalance.entityType === 'group' ? 'Group' : 'Your'} Balance
              </CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${myEntityBalance.balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {myEntityBalance.balance >= 0 ? '+' : ''}{formatCurrency(myEntityBalance.balance)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Fair share: {formatCurrency(myEntityBalance.fairShare)}
              </p>
              <p className="text-xs text-muted-foreground">
                {myEntityBalance.balance >= 0 ? 
                  `${myEntityBalance.entityName} is owed money` : 
                  `${myEntityBalance.entityName} owes money`
                }
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Entity Balances Summary */}
        {entityExpenses.length > 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Balance Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {entityExpenses.map((entity) => {
                const balance = entity.total_spent - groupBalanceData.fair_share_per_entity
                return (
                  <div 
                    key={entity.entity_id} 
                    className={`flex items-center justify-between p-3 border rounded-lg ${
                      entity.entity_id.includes(String(participantId)) || 
                      (groupBalanceData.participant_group_id && entity.entity_id === `group_${groupBalanceData.participant_group_id}`)
                        ? 'bg-primary/5 border-primary/20' 
                        : ''
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium">{entity.entity_name}</h3>
                        <span className="text-xs px-2 py-1 rounded-full bg-secondary text-secondary-foreground">
                          {entity.entity_type}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Spent: {formatCurrency(entity.total_spent)} • 
                        Fair share: {formatCurrency(groupBalanceData.fair_share_per_entity)}
                      </p>
                      {entity.entity_type === 'group' && entity.member_names.length > 1 && (
                        <p className="text-xs text-muted-foreground">
                          Members: {entity.member_names.join(', ')}
                        </p>
                      )}
                    </div>
                    <div className={`text-right ${balance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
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

        {/* Add Expense Button */}
        <div className="flex justify-center">
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="w-full md:w-auto">
                <Plus className="mr-2 h-5 w-5" />
                Add Expense
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Expense</DialogTitle>
                <DialogDescription>
                  Add an expense that you paid for{myEntityBalance.entityType === 'group' ? ' your group' : ' yourself'}.
                </DialogDescription>
              </DialogHeader>
                             <form onSubmit={(e) => {
                 e.preventDefault()
                 addExpense()
               }} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Input
                    id="description"
                    value={newExpenseDescription}
                    onChange={(e) => setNewExpenseDescription(e.target.value)}
                    placeholder="e.g., Groceries, Dinner, Gas"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="amount">Amount ($)</Label>
                  <Input
                    id="amount"
                    type="number"
                    step="0.01"
                    min="0"
                    value={newExpenseAmount}
                    onChange={(e) => setNewExpenseAmount(e.target.value)}
                    placeholder="0.00"
                    required
                  />
                </div>
                <div className="flex justify-end space-x-2">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={addExpenseMutation.isPending}>
                    {addExpenseMutation.isPending ? 'Adding...' : 'Add Expense'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Expenses List */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Expenses</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {expenses.length === 0 ? (
              <div className="text-center py-8">
                <Receipt className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No expenses yet</p>
                <p className="text-sm text-muted-foreground">
                  Add the first expense to get started
                </p>
              </div>
            ) : (
              expenses.map((expense) => (
                <div 
                  key={expense.id} 
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div>
                    <h3 className="font-semibold">{expense.description}</h3>
                    <p className="text-sm text-muted-foreground">
                      Paid by {expense.participants?.name} • {' '}
                      {new Date(expense.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-lg font-semibold">
                    {formatCurrency(expense.amount)}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </main>

      <InstallDrawer />
    </div>
  )
} 