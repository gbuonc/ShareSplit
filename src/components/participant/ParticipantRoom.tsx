import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useParticipant } from "@/contexts/ParticipantContext";
import {
  useParticipantExpenses,
  useParticipantData,
} from "@/hooks/useParticipantData";
import { useAddExpense, useUpdateExpense } from "@/hooks/useMutations";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { SyncIndicator } from "@/components/ui/SyncIndicator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Plus, Banknote, Edit2, ArrowLeft, Check, User, ChevronDown } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Group } from "@/components/ui/icons/group";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useTranslation } from "react-i18next";
import LoadingView from "../ui/loading-view";
import { useCollapsibleState } from "@/hooks/useCollapsibleState";

export default function ParticipantRoom() {
  // Get participant context
  const {
    participantId,
    roomId,
    participantName,
    accessToken,
    clearParticipant,
    addAccessedRoom,
  } = useParticipant();
  const navigate = useNavigate();
  const { t } = useTranslation();

  // Unified data hook
  const unifiedQuery = useParticipantData(accessToken ?? undefined);

  // Expenses hook (still needed for the expenses list)
  const expensesQuery = useParticipantExpenses(roomId ?? undefined);

  const addMutation = useAddExpense();
  const updateMutation = useUpdateExpense();

  // Simple state
  const [newDescription, setNewDescription] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newSplitType, setNewSplitType] = useState("by_participants");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDescription, setEditDescription] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editSplitType, setEditSplitType] = useState("by_participants");
  
  // Persistent collapsible states
  const { states: collapsibleStates, setBalancesOpen, setExpensesOpen } = useCollapsibleState();

  // Unified data extraction
  const unifiedData = unifiedQuery.data;
  const room = useMemo(
    () => ({
      id: unifiedData?.room_id,
      name: unifiedData?.room_name,
    }),
    [unifiedData?.room_id, unifiedData?.room_name]
  );
  const expenses = expensesQuery.data || [];
  const groupBalanceData = unifiedData;
  const entityExpenses = unifiedData?.entities || [];
  const isLoading = unifiedQuery.isLoading || expensesQuery.isLoading;

  // Set up real-time synchronization
  useRealtimeSync({
    roomId: roomId ?? undefined,
    enabled: !!roomId,
  });

  // Single useEffect for redirect
  useEffect(() => {
    if (!participantId || !roomId || !accessToken) {
      navigate("/");
    }
  }, [participantId, roomId, accessToken, navigate]);

  // Update room name in localStorage when fresh room data is available
  useEffect(() => {
    if (
      room &&
      room.name &&
      participantId &&
      roomId &&
      participantName &&
      accessToken
    ) {
      // Update the room name in localStorage with fresh data from database
      addAccessedRoom(
        roomId,
        room.name,
        participantId,
        participantName,
        accessToken
      );
    }
  }, [
    room,
    participantId,
    roomId,
    participantName,
    accessToken,
    addAccessedRoom,
  ]);

  // Simple functions
  const addExpense = async () => {
    if (
      !participantId ||
      !roomId ||
      !newDescription.trim() ||
      !newAmount.trim()
    )
      return;

    const amount = parseFloat(newAmount);
    if (isNaN(amount) || amount <= 0) return;

    try {
      await addMutation.mutateAsync({
        description: newDescription.trim(),
        amount,
        roomId,
        participantId,
        splitType: newSplitType,
      });
      setNewDescription("");
      setNewAmount("");
      setNewSplitType("by_participants");
      setDialogOpen(false);
    } catch (error) {
      console.error("Error:", error);
    }
  };

  const startEdit = (expense: {
    id: number;
    description: string;
    amount: number;
    split_type?: string;
  }) => {
    setEditingId(expense.id);
    setEditDescription(expense.description);
    setEditAmount(expense.amount.toString());
    setEditSplitType(expense.split_type || "by_participants");
    setEditDialogOpen(true);
  };

  const editExpense = async () => {
    if (
      !participantId ||
      !editingId ||
      !editDescription.trim() ||
      !editAmount.trim()
    )
      return;

    const amount = parseFloat(editAmount);
    if (isNaN(amount) || amount <= 0) return;

    try {
      await updateMutation.mutateAsync({
        id: editingId,
        description: editDescription.trim(),
        amount,
        splitType: editSplitType,
        participantId,
      });
      setEditingId(null);
      setEditDescription("");
      setEditAmount("");
      setEditSplitType("by_participants");
      setEditDialogOpen(false);
    } catch (error) {
      console.error("Error:", error);
      alert("Failed to update expense");
    }
  };

  // Simple balance calculation
  const calculateBalance = () => {
    if (!groupBalanceData || !entityExpenses.length) {
      return {
        entityName: "Unknown",
        totalSpent: 0,
        fairShare: 0,
        balance: 0,
        entityType: "individual" as const,
        memberNames: [] as string[],
      };
    }

    const myEntity = entityExpenses.find((entity) => {
      if (groupBalanceData.participant_group_id) {
        return (
          entity.entity_id === `group_${groupBalanceData.participant_group_id}`
        );
      } else {
        return (
          entity.entity_id === `individual_${groupBalanceData.participant_id}`
        );
      }
    });

    if (!myEntity) {
      return {
        entityName: "Unknown",
        totalSpent: 0,
        fairShare: 0,
        balance: 0,
        entityType: "individual" as const,
        memberNames: [] as string[],
      };
    }

    const fairShareByGroups =
      Number(groupBalanceData.fair_share_by_groups) || 0;
    const fairShareByParticipants =
      (Number(groupBalanceData.fair_share_by_participants) || 0) *
      myEntity.member_count;
    const totalFairShare = fairShareByGroups + fairShareByParticipants;
    const totalSpent =
      (Number(myEntity.total_spent_by_groups) || 0) +
      (Number(myEntity.total_spent_by_participants) || 0);
    const balance = totalSpent - totalFairShare;

    return {
      entityName: myEntity.entity_name,
      totalSpent,
      fairShare: totalFairShare,
      balance,
      entityType: myEntity.entity_type,
      memberNames: myEntity.member_names,
    };
  };

  const myBalance = calculateBalance();
  const totalRoomExpenses = expenses.reduce(
    (sum, expense) => sum + expense.amount,
    0
  );

  const formatCurrency = (amount: number) => {
    return amount.toFixed(2);
  };

  // Form reset functions
  const resetNewExpenseForm = () => {
    setNewDescription("");
    setNewAmount("");
    setNewSplitType("by_participants");
  };

  const resetEditExpenseForm = () => {
    setEditingId(null);
    setEditDescription("");
    setEditAmount("");
    setEditSplitType("by_participants");
  };

  if (isLoading) {
    return <LoadingView />;
  }

  if (!room || !groupBalanceData) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">
          {t("participant.room.notFound")}
        </p>
        <Button
          onClick={async () => {
            await clearParticipant();
            navigate("/");
          }}
        >
          {t("common.backToHome")}
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-background">
      {/* iOS-style Header */}
      <div className="sticky top-0 z-40 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 rounded-full hover:bg-muted/50 relative z-10 text-foreground"
                onClick={async () => {
                  await clearParticipant();
                  navigate("/");
                }}
                aria-label="Go back"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <h1 className="text-lg font-semibold text-foreground truncate">
                {room.name}
              </h1>
            </div>
            <SyncIndicator />
          </div>
        </div>
      </div>

      <main className="container mx-auto px-4 pb-32 space-y-6">
        {/* Welcome Message */}
        <div className="text-center pt-4">
          <h2 className="text-md font-semibold text-foreground">
            {t("participant.room.welcome", { name: participantName })}
          </h2>
          {/* <p className="text-sm text-muted-foreground">
            {t("participant.room.welcomeSubtitle")}
          </p> */}
        </div>

        {/* iOS-style Summary Cards */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="">
            <div className="flex items-center space-x-2 mb-2">
              <div className="w-6 h-6  rounded-full flex items-center justify-center">
                <Banknote
                  className="h-6 w-6 text-foreground-muted"
                  strokeWidth={1}
                />
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {t("participant.room.totalExpenses")}
              </span>
            </div>
            <div className="text-xl font-bold text-foreground">
              {formatCurrency(totalRoomExpenses)}
            </div>
          </Card>

          <Card className="">
            <div className="flex items-center space-x-2 mb-2">
              <div className="w-6 h-6 rounded-full flex items-center justify-center">
                {
                  myBalance.entityType === "group" ? <Group className="w-7 h-4" /> : <User className="w-4 h-4" strokeWidth={1} />
                }
                
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {t("participant.room.balance", {
                  type:
                    myBalance.entityType === "group"
                      ? t("participant.room.group")
                      : "",
                })}
              </span>
            </div>
            <div
              className={`text-xl font-bold ${
                myBalance.balance >= 0 ? "text-chart-1" : "text-chart-2"
              }`}
            >
              {myBalance.balance >= 0 ? "+" : ""}
              {formatCurrency(myBalance.balance)}
            </div>
          </Card>
        </div>

        {/* iOS-style Entity Balances Summary */}
        {entityExpenses.length > 0 && (
          <div className="bg-card rounded-2xl border border-border/50 shadow-sm overflow-hidden">
            <Collapsible open={collapsibleStates.balancesOpen} onOpenChange={setBalancesOpen}>
              <CollapsibleTrigger asChild>
                <div className="px-4 py-3 border-b border-border/40 flex items-center justify-between cursor-pointer hover:bg-muted/50 transition-colors">
                  <h2 className="text-base font-semibold text-foreground">
                    {t("participant.room.balanceSummary")}
                  </h2>
                  <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${collapsibleStates.balancesOpen ? 'rotate-180' : ''}`} />
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent>
            <div className="divide-y divide-border/40">
              {entityExpenses
                .sort((a, b) => {
                  // Sort current user's entity first
                  const aIsCurrentUser =
                    a.entity_id.includes(String(participantId)) ||
                    (groupBalanceData.participant_group_id &&
                      a.entity_id ===
                        `group_${groupBalanceData.participant_group_id}`);
                  const bIsCurrentUser =
                    b.entity_id.includes(String(participantId)) ||
                    (groupBalanceData.participant_group_id &&
                      b.entity_id ===
                        `group_${groupBalanceData.participant_group_id}`);

                  if (aIsCurrentUser && !bIsCurrentUser) return -1;
                  if (!aIsCurrentUser && bIsCurrentUser) return 1;
                  return 0;
                })
                .map((entity) => {
                  const fairShareByGroups =
                    Number(groupBalanceData.fair_share_by_groups) || 0;
                  const fairShareByParticipants =
                    (Number(groupBalanceData.fair_share_by_participants) || 0) *
                    entity.member_count;
                  const totalFairShare =
                    fairShareByGroups + fairShareByParticipants;
                  const totalSpent =
                    (Number(entity.total_spent_by_groups) || 0) +
                    (Number(entity.total_spent_by_participants) || 0);
                  const balance = totalSpent - totalFairShare;
                  const isCurrentUser =
                    entity.entity_id.includes(String(participantId)) ||
                    (groupBalanceData.participant_group_id &&
                      entity.entity_id ===
                        `group_${groupBalanceData.participant_group_id}`);

                  return (
                    <div key={entity.entity_id} className="px-4 py-3">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-1 mb-1">
                            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-foreground ${ isCurrentUser
                              ? "text-secondary"
                              : ""}`}>
                              { entity.entity_type === 'group' 
                                ? <Group className="w-7 h-4 ml-[-12px]"  />
                                : <User className="w-4 h-4" strokeWidth={1} />
                              }
                            </div>
                            <h3 className="text-sm font-medium text-foreground">
                              {entity.entity_name}
                            </h3>
                            {/* <span
                              className={`text-xs px-[4px] py-[2px] rounded-md ${
                                isCurrentUser
                                  ? "bg-secondary text-muted-foreground"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {entity.entity_type === "group" &&
                              groupBalanceData.participant_group_id &&
                              entity.entity_id ===
                                `group_${groupBalanceData.participant_group_id}`
                                ? t("participant.room.yourGroup")
                                : t(
                                    `participant.room.entityType.${entity.entity_type}`
                                  )}
                            </span> */}
                          </div>
                          <div className="text-xs text-muted-foreground space-y-0.5">
                            <div>
                              {t("participant.room.spent")}:{" "}
                              <span className="font-medium">
                                {formatCurrency(totalSpent)}
                              </span>{" "}
                              - {t("participant.room.fairShare")}:{" "}
                              <span className="font-medium">
                                {formatCurrency(totalFairShare)}
                              </span>
                            </div>
                            {entity.entity_type === "group" &&
                              entity.member_names.length > 1 && (
                                <div>
                                  {entity.member_count}{" "}
                                  {t("participant.room.members")}:{" "}
                                  {entity.member_names.join(", ")}{" "}
                                </div>
                              )}
                          </div>
                        </div>
                        <div
                          className={`text-right ${
                            balance >= 0 ? "text-chart-1" : "text-chart-2"
                          }`}
                        >
                          <div className="text-lg font-semibold">
                            {balance >= 0 ? "+" : ""}
                            {formatCurrency(balance)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {t(
                              `participant.room.${
                                balance >= 0 ? "owed" : "owes"
                              }`
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
              </CollapsibleContent>
            </Collapsible>
          </div>
        )}

        {/* iOS-style Expenses List */}
        <div className="bg-card rounded-2xl border border-border/50 shadow-sm overflow-hidden">
          <Collapsible open={collapsibleStates.expensesOpen} onOpenChange={setExpensesOpen}>
            <CollapsibleTrigger asChild>
              <div className="px-4 py-3 border-b border-border/40 flex items-center justify-between cursor-pointer hover:bg-muted/50 transition-colors">
                <h2 className="text-base font-semibold text-foreground">
                  {t("participant.room.recentExpenses", { count: expenses.length })}
                </h2>
                <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${collapsibleStates.expensesOpen ? 'rotate-180' : ''}`} />
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent>

          {expenses.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
                <Banknote className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground">
                {t("participant.room.noExpenses")}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/40">
              {expenses.map((expense) => (
                <div key={expense.id} className="px-4 py-2">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <div className="flex flex-col">
                          <div className="text-xs text-muted-foreground">
                          <span className="font-semibold">{new Date(expense.created_at).toLocaleDateString()}</span> - {expense.participants?.name}
                          </div>
                          <h3 className="text-sm font-medium text-foreground flex gap-x-2">
                          {
                              expense.split_type === "by_participants"
                                ? <User className="w-4 h-4" strokeWidth={1} />
                                : <Group className="w-7 h-4 mt-1 ml-[-12px]" />
                            }
                            {expense.description}
                            
                          </h3>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      {expense.paid_by_participant_id === participantId && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-4 w-4 p-0 rounded-full text-foreground"
                          onClick={() => startEdit(expense)}
                          aria-label={t("participant.room.editExpense")}
                        >
                          <Edit2 className="h-3 w-3" strokeWidth={1} />
                        </Button>
                      )}
                      <span className="text-md font-semibold text-foreground">
                        {formatCurrency(expense.amount)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
            </CollapsibleContent>
          </Collapsible>
        </div>

        {/* Edit Dialog */}
        <Dialog
          open={editDialogOpen}
          onOpenChange={(open) => {
            if (!open) {
              resetEditExpenseForm();
            }
            setEditDialogOpen(open);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-foreground">
                {t("participant.room.editExpense")}
              </DialogTitle>
              <DialogDescription>
                {t("participant.room.editExpenseDescription")}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="text-foreground">
                <Label className="text-foreground" htmlFor="edit-description">
                  {t("participant.room.expenseDescription")}
                </Label>
                <Input
                  id="edit-description"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder={t(
                    "participant.room.expenseDescriptionPlaceholder"
                  )}
                  className="mt-2"
                />
              </div>
              <div className="text-foreground">
                <Label htmlFor="edit-amount">
                  {t("participant.room.expenseAmount")}
                </Label>
                <Input
                  id="edit-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  placeholder="0.00"
                  className="mt-2"
                />
              </div>
              <div className="text-foreground">
                <Label>{t("participant.room.splitMethod")}</Label>
                <ToggleGroup
                  type="single"
                  value={editSplitType}
                  onValueChange={(value) => value && setEditSplitType(value)}
                  className="justify-start mt-2 w-full"
                >
                  <ToggleGroupItem
                    value="by_participants"
                    aria-label="Split by participants"
                    className="w-full"
                  >
                    <div className="flex items-center justify-between w-full">
                      <User className="w-4 h-4" strokeWidth={1} />
                      <span>
                        {t("participant.room.splitTypes.by_participants")}
                      </span>
                      <Check
                        className={`h-4 w-4 ${editSplitType === "by_participants" ? "visible" : "invisible"}`}
                      />
                    </div>
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="by_groups"
                    aria-label="Split by groups"
                    className="w-full"
                  >
                    <div className="flex items-center justify-between w-full">
                      <Group className="w-7 h-4" />                      <span>{t("participant.room.splitTypes.by_groups")}</span>
                      <Check
                        className={`h-4 w-4 ${editSplitType === "by_groups" ? "visible" : "invisible"}`}
                      />
                    </div>
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => setEditDialogOpen(false)}
                  className="flex-1 text-foreground"
                >
                  {t("common.cancel")}
                </Button>
                <Button onClick={editExpense} className="flex-1">
                  {t("participant.room.updateExpense")}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Add Expense Dialog */}
        <Dialog
          open={dialogOpen}
          onOpenChange={(open) => {
            if (!open) {
              resetNewExpenseForm();
            }
            setDialogOpen(open);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-foreground">
                {t("participant.room.addExpense")}
              </DialogTitle>
              <DialogDescription>
                {t("participant.room.addExpenseDescription")}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="text-foreground">
                <Label htmlFor="description">
                  {t("participant.room.expenseDescription")}
                </Label>
                <Input
                  id="description"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder={t("participant.room.expenseDescription")}
                  className="mt-2"
                />
              </div>
              <div className="text-foreground">
                <Label htmlFor="amount">
                  {t("participant.room.expenseAmount")}
                </Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  min="0"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  placeholder="0.00"
                  className="mt-2"
                />
              </div>
              <div className="text-foreground">
                <Label>{t("participant.room.splitMethod")}</Label>
                <ToggleGroup
                  type="single"
                  value={newSplitType}
                  onValueChange={(value) => value && setNewSplitType(value)}
                  className="justify-start mt-2 w-full"
                >
                  <ToggleGroupItem
                    value="by_participants"
                    aria-label="Split by participants"
                    className="w-full"
                  >
                    <div className="flex items-center justify-between w-full">
                      <User className="w-4 h-4" strokeWidth={1} />
                      <span>
                        {t("participant.room.splitTypes.by_participants")}
                      </span>
                      <Check
                        className={`h-4 w-4 ${newSplitType === "by_participants" ? "visible" : "invisible"}`}
                      />
                    </div>
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="by_groups"
                    aria-label="Split by groups"
                    className="w-full"
                  >
                    <div className="flex items-center justify-between w-full">
                      <Group className="w-7 h-4" />
                      <span>{t("participant.room.splitTypes.by_groups")}</span>
                      <Check
                        className={`h-4 w-4 ${newSplitType === "by_groups" ? "visible" : "invisible"}`}
                      />
                    </div>
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => setDialogOpen(false)}
                  className="flex-1 text-foreground"
                >
                  {t("common.cancel")}
                </Button>
                <Button onClick={addExpense} className="flex-1">
                  {t("participant.room.addExpense")}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* iOS-style Floating Action Button */}
        <div className="fixed bottom-20 right-4 z-50">
          <Button
            size="lg"
            className="rounded-full w-16 h-16 shadow-xl bg-primary hover:bg-primary/90 border-0"
            onClick={() => setDialogOpen(true)}
          >
            <Plus className="h-7 w-7" strokeWidth={3}/>
          </Button>
        </div>
      </main>
    </div>
  );
}
