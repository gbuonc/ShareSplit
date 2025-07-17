import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParticipant } from '@/contexts/ParticipantContext'
import { useParticipantRoom, useParticipantExpenses, useGroupBalanceData, useEntityExpensesWithSplitTypes } from '@/hooks/useParticipantData'
import { useAddExpense, useUpdateExpense, useDeleteExpense } from '@/hooks/useMutations'
import { useRealtimeSync } from '@/hooks/useRealtimeSync'
import { SyncIndicator } from '@/components/ui/SyncIndicator'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Header } from '@/components/ui/header'
import { Plus, Coins, Users, Edit2 } from 'lucide-react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useTranslation } from 'react-i18next'

export default function ParticipantRoom() {
  // Get participant context
  const { participantId, roomId, participantName, accessToken, clearParticipant, addAccessedRoom } = useParticipant()
  const navigate = useNavigate()
  const { t } = useTranslation()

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

  // Form reset functions
  const resetNewExpenseForm = () => {
    setNewDescription('')
    setNewAmount('')
    setNewSplitType('by_participants')
  }

  const resetEditExpenseForm = () => {
    setEditingId(null)
    setEditDescription('')
    setEditAmount('')
    setEditSplitType('by_participants')
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">{t('common.loading')}</p>
        </div>
      </div>
    )
  }

  if (!room || !groupBalanceData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">{t('participant.room.notFound')}</p>
        <Button onClick={async () => { await clearParticipant(); navigate('/') }}>
          {t('common.backToHome')}
        </Button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <Header showParticipantInfo={true} />
      
      {/* Fixed Sync Indicator */}
      <div className="fixed top-18 left-4 z-50">
        <SyncIndicator className="text-xs" />
      </div>
      
      {/* Room Info Section */}
      <div className="container mx-auto px-2 pt-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold">{room.name}</h1>
        </div>
      </div>
      
      <main className="container mx-auto px-4 pb-24 space-y-4">
        {/* Compact Summary Row */}
        <div className="flex w-full items-stretch justify-between my-2">
          <div className="flex-1 flex flex-col items-center py-3">
            <div className="w-full">
              <div className="rounded-lg p-2 flex flex-col items-center">
                <div className="flex items-center mb-1">
                  <Coins className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-medium ml-1">{t('participant.room.totalExpenses')}</span>
                </div>
                <div className="text-3xl font-bold text-primary">
                  {formatCurrency(totalRoomExpenses)}
                </div>
              </div>
            </div>
          </div>
          <div className="flex-1 flex flex-col items-center py-3">
            <div className="w-full">
              <div className="rounded-lg bg-secondary p-2 flex flex-col items-center shadow">
                <div className="flex items-center mb-1">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-medium ml-1">
                    {t('participant.room.balance', { type: myBalance.entityType === 'group' ? t('participant.room.group') : '' })}
                  </span>
                </div>
                <div className={`text-3xl font-bold ${myBalance.balance >= 0 ? 'text-accent-foreground' : 'text-destructive'}`}>
                  {myBalance.balance >= 0 ? '+' : ''}{formatCurrency(myBalance.balance)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Entity Balances Summary */}
        {entityExpenses.length > 1 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-center">{t('participant.room.balanceSummary')}</CardTitle>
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
                    className={`flex items-center justify-between ${entityExpenses.length - 1 !== entityExpenses.findIndex(e => e.entity_id === entity.entity_id) ? 'border-b pb-2' : ''}`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center">
                        <h3 className="font-medium">{entity.entity_name}</h3>
                        <span className={`text-xs px-1 py-0.5 mx-2 text-secondary-foreground 
                          ${
                            entity.entity_id.includes(String(participantId)) || 
                            (groupBalanceData.participant_group_id && entity.entity_id === `group_${groupBalanceData.participant_group_id}`)
                              ? 'bg-accent' 
                              : 'bg-secondary'
                          }`}>
                          {entity.entity_type === 'group' && groupBalanceData.participant_group_id && entity.entity_id === `group_${groupBalanceData.participant_group_id}`
                            ? t('participant.room.yourGroup')
                            : t(`participant.room.entityType.${entity.entity_type}`)}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {t('participant.room.spent')}: <strong>{formatCurrency(totalSpent)}</strong> • 
                        {t('participant.room.fairShare')}: <strong>{formatCurrency(totalFairShare)}</strong>
                      </p>
                      {entity.entity_type === 'group' && entity.member_names.length > 1 && (
                        <p className="text-[10px] text-muted-foreground">
                          {t('participant.room.members')}: {entity.member_names.join(', ')} ({entity.member_count})
                        </p>
                      )}
                    </div>
                    <div className={`text-right ${balance >= 0 ? 'text-accent-foreground' : 'text-destructive'}`}>
                      <div className="font-semibold">
                        {balance >= 0 ? '+' : ''}{formatCurrency(balance)}
                      </div>
                      <div className="text-xs">
                        {t(`participant.room.${balance >= 0 ? 'owed' : 'owes'}`)}
                      </div>
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        )}

        {/* Expenses List */}
        <div className="container mx-auto px-2 pt-2">
            <div className="text-center text-bold font-medium">
              {t('participant.room.recentExpenses', { count: expenses.length })}
            </div>
          
            {expenses.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">{t('participant.room.noExpenses')}</p>
            ) : (
              <div className="space-y-1">
                {expenses.map((expense, idx) => (
                  <div key={expense.id}>
                    <div className="flex items-center justify-between py-1">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {new Date(expense.created_at).toLocaleDateString()}
                        </p>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base">{expense.description}</h3>
                          <span className="text-xs px-1 py-0.5 bg-secondary text-secondary-foreground">
                            {t(`participant.room.splitTypes.${expense.split_type === 'by_participants' ? 'by_participants' : 'by_groups'}`)}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {expense.participants?.name}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {expense.paid_by_participant_id === participantId && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-4 w-4 p-0"
                            onClick={() => startEdit(expense)}
                            aria-label={t('participant.room.editExpense')}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                        )}
                        <span className="font-bold text-lg">{formatCurrency(expense.amount)}</span>
                      </div>
                    </div>
                    {idx < expenses.length - 1 && <hr className="border-t border-secondary" />}
                  </div>
                ))}
              </div>
            )}
        </div>

        {/* Edit Dialog */}
        <Dialog 
          open={editDialogOpen} 
          onOpenChange={(open) => {
            if (!open) {
              resetEditExpenseForm()
            }
            setEditDialogOpen(open)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('participant.room.editExpense')}</DialogTitle>
              <DialogDescription>{t('participant.room.editExpenseDescription')}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-description" className="mb-2">{t('participant.room.description')}</Label>
                <Input
                  id="edit-description"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder={t('participant.room.descriptionPlaceholder')}
                />
              </div>
              <div>
                <Label htmlFor="edit-amount" className="mb-2">{t('participant.room.amount')}</Label>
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
                <Label>{t('participant.room.splitMethod')}</Label>
                <ToggleGroup
                  type="single"
                  value={editSplitType}
                  onValueChange={(value) => value && setEditSplitType(value as 'by_groups' | 'by_participants')}
                  className="mt-2 grid w-full grid-cols-2"
                >
                  <ToggleGroupItem value="by_groups" aria-label={t('participant.room.splitTypes.by_groups')} className="border border-muted-accent">
                    {editSplitType === 'by_groups' && (
                      <span className="inline-block mr-1 align-middle">
                        <svg width="16" height="16" fill="none" viewBox="0 0 16 16">
                          <path d="M4 8.5l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </span>
                    )}
                    {t('participant.room.splitTypes.by_groups')}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="by_participants" aria-label={t('participant.room.splitTypes.by_participants')} className="border border-muted-accent">
                    {editSplitType === 'by_participants' && (
                      <span className="inline-block mr-1 align-middle">
                        <svg width="16" height="16" fill="none" viewBox="0 0 16 16">
                          <path d="M4 8.5l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </span>
                    )}
                    {t('participant.room.splitTypes.by_participants')}
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
              <div className="flex justify-between">
                <Button
                  variant="destructive"
                  onClick={() => {
                    if (editingId && confirm(t('participant.room.deleteConfirm'))) {
                      deleteExpense(editingId)
                      setEditDialogOpen(false)
                    }
                  }}
                >
                  {t('common.delete')}
                </Button>
                <div className="flex space-x-2">
                  <Button 
                    variant="ghost" 
                    onClick={() => {
                      resetEditExpenseForm()
                      setEditDialogOpen(false)
                    }}
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button onClick={editExpense} disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? t('participant.room.updating') : t('participant.room.update')}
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
          <Dialog 
            open={dialogOpen} 
            onOpenChange={(open) => {
              if (!open) {
                resetNewExpenseForm()
              }
              setDialogOpen(open)
            }}
          >
            <DialogTrigger asChild>
              <Button size="lg" className="w-full">
                <Plus className="mr-2 h-5 w-5" />
                {t('participant.room.addExpense')}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t('participant.room.addExpense')}</DialogTitle>
                <DialogDescription>{t('participant.room.addExpenseDescription')}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="description" className="mb-2">{t('participant.room.description')}</Label>
                  <Input
                    id="description"
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder={t('participant.room.descriptionPlaceholder')}
                  />
                </div>
                <div>
                  <Label htmlFor="amount" className="mb-2">{t('participant.room.amount')}</Label>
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
                  <Label>{t('participant.room.splitMethod')}</Label>
                  <ToggleGroup
                    type="single"
                    value={newSplitType}
                    onValueChange={(value) => value && setNewSplitType(value as 'by_groups' | 'by_participants')}
                    className="mt-2 grid w-full grid-cols-2"
                  >
                    <ToggleGroupItem value="by_groups" aria-label={t('participant.room.splitTypes.by_groups')} className="border border-muted-accent">
                      {newSplitType === 'by_groups' && (
                        <span className="inline-block mr-1 align-middle">
                          <svg width="16" height="16" fill="none" viewBox="0 0 16 16">
                            <path d="M4 8.5l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </span>
                      )}
                      {t('participant.room.splitTypes.by_groups')}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="by_participants" aria-label={t('participant.room.splitTypes.by_participants')} className="border border-muted-accent">
                      {newSplitType === 'by_participants' && (
                        <span className="inline-block mr-1 align-middle">
                          <svg width="16" height="16" fill="none" viewBox="0 0 16 16">
                            <path d="M4 8.5l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </span>
                      )}
                      {t('participant.room.splitTypes.by_participants')}
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>
                <div className="flex justify-end space-x-2">
                  <Button 
                    variant="ghost" 
                    onClick={() => {
                      resetNewExpenseForm()
                      setDialogOpen(false)
                    }}
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button onClick={addExpense} disabled={addMutation.isPending}>
                    {addMutation.isPending ? t('participant.room.adding') : t('participant.room.add')}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  )
} 