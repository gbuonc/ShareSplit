import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { useRoomData } from "@/hooks/useRoomData";
import {
  useCreateParticipant,
  useCreateGroup,
  useRegenerateToken,
  useDeleteParticipant,
  useDeleteRoom,
  useDeleteGroup,
  useUpdateRoomName,
  useUpdateGroupName,
  useUpdateParticipantName,
} from "@/hooks/useMutations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  Plus,
  Copy,
  Link as LinkIcon,
  Users,
  User,
  Banknote,
  Check,
  Trash2,
  RotateCcw,
  ArrowLeft,
  Share,
  MoreHorizontal,
  Pencil,
  ShieldUser,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Participant } from "@/hooks/useRoomData";
import LoadingView from "../ui/loading-view";
import SwirlingEffectSpinner from "../ui/spinner";

export default function RoomDetail() {
  const { t } = useTranslation();
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  // React Query hooks
  const { data, isLoading, error } = useRoomData(roomId, user?.id);

  const createGroupMutation = useCreateGroup();
  const createParticipantMutation = useCreateParticipant();
  const regenerateTokenMutation = useRegenerateToken();
  const deleteParticipantMutation = useDeleteParticipant();
  const deleteGroupMutation = useDeleteGroup();
  const deleteRoomMutation = useDeleteRoom();
  const updateRoomNameMutation = useUpdateRoomName();
  const updateGroupNameMutation = useUpdateGroupName();
  const updateParticipantNameMutation = useUpdateParticipantName();

  // Reset form state when modal closes
  const resetForm = () => {
    setNewParticipantName("");
    setSelectedGroupId("individual");
    setNewGroupName("");
    setLinkAsAdminParticipant(false);
  };

  // Local state for forms
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newParticipantName, setNewParticipantName] = useState("");
  const [newGroupName, setNewGroupName] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState("individual");
  const [linkAsAdminParticipant, setLinkAsAdminParticipant] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [deleteParticipantDialogOpen, setDeleteParticipantDialogOpen] =
    useState(false);
  const [participantToDelete, setParticipantToDelete] =
    useState<Participant | null>(null);
  const [deleteGroupDialogOpen, setDeleteGroupDialogOpen] = useState(false);
  const [groupToDelete, setGroupToDelete] = useState<string | null>(null);
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [renameType, setRenameType] = useState<
    "room" | "group" | "participant" | null
  >(null);
  const [renameTarget, setRenameTarget] = useState<{
    id: number;
    currentName: string;
  } | null>(null);
  const [newName, setNewName] = useState("");
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Reset form when modal closes
  useEffect(() => {
    if (!dialogOpen) {
      resetForm();
    }
  }, [dialogOpen]);

  useEffect(() => {
    if (!isLoading && (error || !data)) {
      navigate("/");
    }
  }, [isLoading, error, data, navigate]);

  if (isLoading) {
    return <LoadingView />;
  }

  if (error || !data) {
    return null;
  }

  const { room, groups, participants, expenses } = data;

  // Calculate stats
  const groupCount = groups.length;
  const totalExpenses = expenses.reduce(
    (sum, expense) => sum + expense.amount,
    0
  );

  // Check if admin participant already exists
  const hasAdminParticipant = participants.some(
    (participant) => participant.admin_user_id === user?.id
  );

  const createParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newParticipantName.trim()) return;

    try {
      // Determine group ID - "individual" means null (no group)
      const groupId =
        selectedGroupId === "individual" ? null : parseInt(selectedGroupId);

      // Create the participant
      await createParticipantMutation.mutateAsync({
        name: newParticipantName.trim(),
        roomId: room.id,
        groupId,
        admin_user_id: linkAsAdminParticipant ? user?.id : null,
      });

      setNewParticipantName("");
      setSelectedGroupId("individual");
      setLinkAsAdminParticipant(false);
      setDialogOpen(false);
    } catch (error) {
      console.error("Error creating participant:", error);
    }
  };

  const regenerateToken = async (participantId: number) => {
    if (!roomId) return;

    try {
      await regenerateTokenMutation.mutateAsync({
        participantId,
        roomId: parseInt(roomId),
      });
    } catch (error) {
      console.error("Error regenerating token:", error);
    }
  };

  const copyAccessLink = async (token: string) => {
    const link = `${window.location.origin}/#${token}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedToken("link-" + token);
      setTimeout(() => setCopiedToken(null), 2000);
    } catch (error) {
      console.error("Failed to copy link:", error);
    }
  };

  const copyToken = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      setCopiedToken("token-" + token);
      setTimeout(() => setCopiedToken(null), 2000);
    } catch (error) {
      console.error("Failed to copy token:", error);
    }
  };

  const shareAccessLink = async (token: string, participantName: string) => {
    const shareUrl = `${window.location.origin}/#${token}`;

    // Get admin name - either the linked participant name or admin email
    const adminParticipant = participants.find(
      (p) => p.admin_user_id === user?.id
    );
    const adminName = adminParticipant
      ? adminParticipant.name
      : user?.email || "Admin";

    // Get app URL from environment or use current origin
    const appUrl = import.meta.env.VITE_APP_URL || window.location.origin;

    if (navigator.share) {
      try {
        await navigator.share({
          title: t("admin.roomDetail.share.title"),
          text: t("admin.roomDetail.share.message", {
            participant_name: participantName,
            room_name: room.name,
            admin_name: adminName,
            invite_code: token,
            app_url: appUrl,
            room_url: shareUrl,
          }),
          url: shareUrl,
        });
      } catch {
        // User cancelled or share failed, fallback to copy
        copyAccessLink(token);
      }
    } else {
      // Web Share API not supported, fallback to copy
      copyAccessLink(token);
    }
  };

  // Group participants by group
  const groupedParticipants = groups.map((group) => ({
    group,
    participants: participants.filter((p) => p.group_id === group.id),
  }));
  const ungroupedParticipants = participants.filter((p) => !p.group_id);

  const handleAddNewGroup = async () => {
    if (!newGroupName.trim()) return;

    try {
      const newGroup = await createGroupMutation.mutateAsync({
        name: newGroupName.trim(),
        roomId: parseInt(roomId!),
      });

      setNewGroupName("");
      setSelectedGroupId(newGroup.id.toString());

      // Scroll to the latest group
      setTimeout(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop =
            scrollContainerRef.current.scrollHeight;
        }
      }, 100);
    } catch (error) {
      console.error("Error creating group:", error);
    }
  };

  const deleteRoom = () => {
    if (roomId) {
      deleteRoomMutation.mutate(parseInt(roomId));
    }
  };

  const deleteParticipant = () => {
    if (participantToDelete && roomId) {
      deleteParticipantMutation.mutate(
        {
          participantId: participantToDelete.id,
          roomId: roomId,
        },
        {
          onSuccess: () => {
            setDeleteParticipantDialogOpen(false);
            setParticipantToDelete(null);
          },
        }
      );
    }
  };

  const deleteGroup = () => {
    if (groupToDelete && roomId) {
      deleteGroupMutation.mutate(
        {
          groupId: parseInt(groupToDelete),
          roomId: roomId,
        },
        {
          onSuccess: () => {
            setDeleteGroupDialogOpen(false);
            setGroupToDelete(null);
          },
        }
      );
    }
  };

  const openRenameDialog = (
    type: "room" | "group" | "participant",
    id: number,
    currentName: string
  ) => {
    setRenameType(type);
    setRenameTarget({ id, currentName });
    setNewName(currentName);
    setRenameDialogOpen(true);
  };

  const handleRename = () => {
    if (!renameTarget || !newName.trim()) return;

    const trimmedName = newName.trim();
    if (trimmedName === renameTarget.currentName) {
      setRenameDialogOpen(false);
      return;
    }

    switch (renameType) {
      case "room":
        if (roomId) {
          updateRoomNameMutation.mutate(
            { roomId: parseInt(roomId), name: trimmedName },
            {
              onSuccess: () => {
                setRenameDialogOpen(false);
                setRenameTarget(null);
                setNewName("");
              },
            }
          );
        }
        break;
      case "group":
        updateGroupNameMutation.mutate(
          { groupId: renameTarget.id, name: trimmedName },
          {
            onSuccess: () => {
              setRenameDialogOpen(false);
              setRenameTarget(null);
              setNewName("");
            },
          }
        );
        break;
      case "participant":
        updateParticipantNameMutation.mutate(
          { participantId: renameTarget.id, name: trimmedName },
          {
            onSuccess: () => {
              setRenameDialogOpen(false);
              setRenameTarget(null);
              setNewName("");
            },
          }
        );
        break;
    }
  };

  return (
    <div className="min-h-full bg-background">
      {/* iOS-Style Sticky Header */}
      <div className="sticky top-0 z-40 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/admin")}
              className="h-10 w-10 p-0 rounded-full  hover:bg-muted/50 text-foreground"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-semibold text-foreground truncate">
                  {room.name}
                </h1>
                {editMode && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 w-6 p-0 rounded-full hover:bg-muted/50 text-foreground"
                    onClick={() => openRenameDialog("room", room.id, room.name)}
                    aria-label={t("admin.roomDetail.rename.room")}
                  >
                    <Pencil className="h-3 w-3" />
                  </Button>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {t("admin.dashboard.stats.created", {
                  date: new Date(room.created_at).toLocaleDateString(),
                })}
              </p>
            </div>
            {editMode ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditMode(false)}
                className="h-10 px-4 rounded-full hover:bg-muted/50 text-foreground"
              >
                {t("admin.roomDetail.group.done")}
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMenuOpen(true)}
                className="h-10 w-10 p-0 rounded-full hover:bg-muted/50 text-foreground"
                aria-label="More options"
              >
                <MoreHorizontal className="h-5 w-5" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* iOS-Style Content */}
      <div className="p-4 space-y-6">
        {/* iOS-Style Stats Cards */}
        <div className="grid grid-cols-3 gap-3">
          <Card className="">
            <CardContent className="p-4 text-center p-0">
              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center mx-auto mb-2">
                <Users className="h-4 w-4 text-foreground" />
              </div>
              <div className="text-xs font-medium text-muted-foreground mb-1">
                {t("admin.roomDetail.stats.groups")}
              </div>
              <div className="text-lg font-bold text-foreground">
                {groupCount}
              </div>
            </CardContent>
          </Card>
          <Card className="">
            <CardContent className="p-4 text-center p-0">
              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center mx-auto mb-2">
                <User className="h-4 w-4 text-foreground" />
              </div>
              <div className="text-xs font-medium text-muted-foreground mb-1">
                {t("admin.roomDetail.stats.participants")}
              </div>
              <div className="text-lg font-bold text-foreground">
                {participants.length}
              </div>
            </CardContent>
          </Card>
          <Card className="">
            <CardContent className="p-4 text-center p-0">
              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center mx-auto mb-2">
                <Banknote className="h-4 w-4 text-foreground" />
              </div>
              <div className="text-xs font-medium text-muted-foreground mb-1">
                {t("admin.roomDetail.stats.expenses")}
              </div>
              <div className="text-lg font-bold text-foreground">
                {totalExpenses.toFixed(2)}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* iOS-Style Empty State */}
        {participants.length === 0 && groupedParticipants.length === 0 ? (
          <div className="flex flex-col items-center justify-center min-h-[40vh] text-center">
            <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-6">
              <User
                className="w-10 h-10 text-muted-foreground"
                strokeWidth={1}
              />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">
              {t("admin.roomDetail.empty.title")}
            </h3>
            <p className="text-muted-foreground mb-8 max-w-sm">
              {t("admin.roomDetail.empty.description")}
            </p>
          </div>
        ) : (
          <>
            {/* iOS-Style Groups & Participants */}
            <div className="space-y-4">
              {/* Grouped participants */}
              {groupedParticipants.map(({ group, participants }) => (
                <Card key={group.id} className="">
                  <CardHeader className="flex flex-row items-center justify-between p-0 gap-0 pb-0 h-auto">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg font-semibold text-foreground p-0 mb-0">
                        {group.name}
                      </CardTitle>
                      {editMode && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 rounded-full  hover:bg-muted/50"
                          onClick={() =>
                            openRenameDialog("group", group.id, group.name)
                          }
                          aria-label={t("admin.roomDetail.rename.group")}
                        >
                          <Pencil className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                    <div className="flex items-center">
                      {editMode ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 rounded-full text-destructive hover:text-destructive hover:bg-destructive/10 transition-colors"
                          onClick={() => {
                            setGroupToDelete(group.id.toString());
                            setDeleteGroupDialogOpen(true);
                          }}
                          aria-label={t("admin.roomDetail.group.delete")}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    {participants.length === 0 ? (
                      <div className="text-sm text-muted-foreground py-4">
                        {t("admin.roomDetail.empty.description")}
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {participants.map((participant) => (
                          <div key={participant.id} className="">
                            {/* Content Section */}
                            <div className="mb-3">
                              {/* Name and Admin Badge Row */}
                              <div className="flex items-center gap-2 mb-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-foreground truncate">
                                    {participant.name}
                                  </span>
                                  {participant.admin_user_id === user?.id && (
                                    <ShieldUser className="h-4 w-4 text-accent flex-shrink-0" />
                                  )}
                                  {editMode && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-5 w-5 p-0 rounded-full  hover:bg-muted/50"
                                      onClick={() =>
                                        openRenameDialog(
                                          "participant",
                                          participant.id,
                                          participant.name
                                        )
                                      }
                                      aria-label={t(
                                        "admin.roomDetail.rename.participant"
                                      )}
                                    >
                                      <Pencil className="h-3 w-3" />
                                    </Button>
                                  )}
                                  {editMode ? (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-9 w-9 rounded-full text-destructive hover:text-destructive hover:bg-destructive/10 transition-colors"
                                      onClick={() => {
                                        setParticipantToDelete(participant);
                                        setDeleteParticipantDialogOpen(true);
                                      }}
                                      aria-label={t(
                                        "admin.roomDetail.participants.actions.delete"
                                      )}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  ) : null}
                                </div>
                              </div>

                              {/* Token Row */}
                              <div className="mb-2 flex justify-between">
                                <div className="flex-basis-[50%] flex align-end">
                                  <div className="truncate rounded-lg px-2 py-1 bg-muted/30 border border-border/50 dark:border-border dark:bg-background flex items-center">
                                    <span className="flex items-center font-mono text-md w-full text-secondary dark:text-primary gap-1">
                                      {" "}
                                      <span className="text-xs text-muted-foreground dark: text-accent font-sans">
                                        {t(
                                          "admin.roomDetail.participants.invitationCode"
                                        )}
                                        :
                                      </span>{" "}
                                      {participant.invitation_code}
                                    </span>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="rounded-full hover:bg-muted/50 transition-colors size-2 ml-2 text-foreground/70"
                                      onClick={() =>
                                        regenerateToken(participant.id)
                                      }
                                      aria-label={t(
                                        "admin.roomDetail.participants.actions.regenerateToken"
                                      )}
                                    >
                                      <RotateCcw className="h-4 w-4" />
                                    </Button>
                                  </div>

                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="hover:bg-muted/50 transition-colors text-foreground/70"
                                    onClick={() =>
                                      copyToken(
                                        participant.invitation_code || ""
                                      )
                                    }
                                    aria-label={t(
                                      "admin.roomDetail.participants.actions.copyToken"
                                    )}
                                  >
                                    {copiedToken ===
                                    "token-" + participant.invitation_code ? (
                                      <Check className="h-4 w-4 text-green-500" />
                                    ) : (
                                      <Copy className="h-4 w-4" />
                                    )}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="hover:bg-muted/50 transition-colors text-foreground/70"
                                    onClick={() =>
                                      copyAccessLink(
                                        participant.invitation_code || ""
                                      )
                                    }
                                    aria-label={t(
                                      "admin.roomDetail.participants.actions.copyLink"
                                    )}
                                  >
                                    {copiedToken ===
                                    "link-" + participant.invitation_code ? (
                                      <Check className="h-4 w-4 text-green-500" />
                                    ) : (
                                      <LinkIcon className="h-4 w-4" />
                                    )}
                                  </Button>
                                  {/* Original access token (commented): {participant.access_token} */}
                                </div>

                                {/* Action Buttons Row */}
                                <div className="nowrap flex-basis-[50%] flex align-end justify-end">
                                  <Button
                                    variant="ghost"
                                    className="h-9 w-9 rounded-full hover:bg-muted/50 transition-colors bg-accent dark:bg-accent text-accent-foreground dark:text-accent-foreground"
                                    onClick={() =>
                                      shareAccessLink(
                                        participant.invitation_code || "",
                                        participant.name
                                      )
                                    }
                                    aria-label={t(
                                      "admin.roomDetail.participants.actions.share"
                                    )}
                                  >
                                    <Share className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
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
                <Card className="">
                  <CardHeader className="flex flex-row items-center justify-between p-0 gap-0 pb-0 h-auto">
                    <CardTitle className="text-lg font-semibold text-foreground p-0 mb-0">
                      {t("admin.roomDetail.participants.individual")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="">
                      {ungroupedParticipants.map((participant) => (
                        <div key={participant.id} className="">
                          {/* Content Section */}
                          <div className="mb-3">
                            {/* Name and Admin Badge Row */}
                            <div className="flex items-center gap-2 mb-3">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-foreground truncate">
                                  {participant.name}
                                </span>
                                {participant.admin_user_id === user?.id && (
                                  <ShieldUser className="h-4 w-4 text-accent flex-shrink-0" />
                                )}
                                {editMode && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-5 w-5 p-0 rounded-full  hover:bg-muted/50"
                                    onClick={() =>
                                      openRenameDialog(
                                        "participant",
                                        participant.id,
                                        participant.name
                                      )
                                    }
                                    aria-label={t(
                                      "admin.roomDetail.rename.participant"
                                    )}
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                )}
                                {editMode ? (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-9 w-9 rounded-full text-destructive hover:text-destructive hover:bg-destructive/10 transition-colors"
                                    onClick={() => {
                                      setParticipantToDelete(participant);
                                      setDeleteParticipantDialogOpen(true);
                                    }}
                                    aria-label={t(
                                      "admin.roomDetail.participants.actions.delete"
                                    )}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                ) : null}
                              </div>
                            </div>

                            {/* Token Row */}
                            <div className="mb-2 flex justify-between">
                              <div className="flex-basis-[50%] flex align-end">
                                {/* Show invitation code instead of access token */}

                                <div className="truncate rounded-lg px-2 py-1 bg-muted/30 border border-border/50 dark:border-border dark:bg-background flex items-center">
                                  <span className="flex items-center font-mono text-md w-full text-secondary dark:text-primary gap-1">
                                    {" "}
                                    <span className="text-xs text-muted-foreground dark: text-accent font-sans">
                                      {t(
                                        "admin.roomDetail.participants.invitationCode"
                                      )}
                                      :
                                    </span>{" "}
                                    {participant.invitation_code}
                                  </span>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="rounded-full hover:bg-muted/50 transition-colors size-2 ml-2 text-foreground/70"
                                    onClick={() =>
                                      regenerateToken(participant.id)
                                    }
                                    aria-label={t(
                                      "admin.roomDetail.participants.actions.regenerateToken"
                                    )}
                                  >
                                    <RotateCcw className="h-4 w-4" />
                                  </Button>
                                </div>

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="hover:bg-muted/50 transition-colors text-foreground/70"
                                  onClick={() =>
                                    copyToken(participant.invitation_code || "")
                                  }
                                  aria-label={t(
                                    "admin.roomDetail.participants.actions.copyToken"
                                  )}
                                >
                                  {copiedToken ===
                                  "token-" + participant.invitation_code ? (
                                    <Check className="h-4 w-4 text-green-500" />
                                  ) : (
                                    <Copy className="h-4 w-4" />
                                  )}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="hover:bg-muted/50 transition-colors text-foreground/70"
                                  onClick={() =>
                                    copyAccessLink(
                                      participant.invitation_code || ""
                                    )
                                  }
                                  aria-label={t(
                                    "admin.roomDetail.participants.actions.copyLink"
                                  )}
                                >
                                  {copiedToken ===
                                  "link-" + participant.invitation_code ? (
                                    <Check className="h-4 w-4 text-green-500" />
                                  ) : (
                                    <LinkIcon className="h-4 w-4" />
                                  )}
                                </Button>
                                {/* Original access token (commented): {participant.access_token} */}
                              </div>

                              {/* Action Buttons Row */}
                              <div className="nowrap flex-basis-[50%] flex align-end justify-end">
                                <Button
                                  variant="ghost"
                                  className="h-9 w-9 rounded-full hover:bg-muted/50 transition-colors bg-accent dark:bg-accent text-accent-foreground dark:text-accent-foreground"
                                  onClick={() =>
                                    shareAccessLink(
                                      participant.invitation_code || "",
                                      participant.name
                                    )
                                  }
                                  aria-label={t(
                                    "admin.roomDetail.participants.actions.share"
                                  )}
                                >
                                  <Share className="h-4 w-4" />
                                </Button>
                              </div>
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
              <Plus className="w-7 h-7" strokeWidth={3} />
            </Button>
            <DialogContent className="p-0 max-w-md mx-auto">
              {/* iOS-Style Modal Header */}
              <div className="sticky top-0 z-40 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
                <div className="flex items-center justify-between p-4">
                  <h2 className="text-lg font-semibold text-foreground">
                    {t("admin.roomDetail.participant.title")}
                  </h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDialogOpen(false)}
                    className="h-8 w-8 p-0 rounded-full hover:bg-muted/50 text-foreground"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* iOS-Style Modal Content */}
              <div className="p-4 space-y-6">
                <form onSubmit={createParticipant} className="space-y-6">
                  {/* Participant Name */}
                  <div className="space-y-2">
                    <Label
                      htmlFor="newParticipantName"
                      className="text-sm font-medium text-foreground"
                    >
                      {t("admin.roomDetail.participant.name")}
                    </Label>
                    <Input
                      id="newParticipantName"
                      value={newParticipantName}
                      onChange={(e) => setNewParticipantName(e.target.value)}
                      placeholder={t(
                        "admin.roomDetail.participant.namePlaceholder"
                      )}
                      required
                    />
                  </div>

                  {/* Group Selection */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">
                      {t("admin.roomDetail.participant.groupSelect")}
                    </Label>

                    {/* Groups List with Inline Creation */}
                    <div className="space-y-2">
                      {/* Scrollable Groups Area */}
                      <div className="relative" ref={scrollContainerRef}>
                        <div className="max-h-[200px] overflow-y-auto rounded-xl border border-border/30 bg-muted/10 scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent hover:scrollbar-thumb-gray-400">
                          <div className="p-2 space-y-1">
                            {/* Individual Group (always available) */}
                            <div
                              className={cn(
                                "flex items-center justify-between p-3 rounded-lg border-2 cursor-pointer transition-colors",
                                selectedGroupId === "individual"
                                  ? "border-primary bg-primary/5"
                                  : "border-border hover:border-border/80"
                              )}
                              onClick={() => setSelectedGroupId("individual")}
                            >
                              <span className="text-sm font-medium text-foreground">
                                Individual
                              </span>
                              {selectedGroupId === "individual" && (
                                <Check className="h-4 w-4 text-secondary" />
                              )}
                            </div>

                            {/* Existing Groups */}
                            {groups.map((group) => (
                              <div
                                key={group.id}
                                className={cn(
                                  "flex items-center justify-between p-3 rounded-lg border-2 cursor-pointer transition-colors",
                                  selectedGroupId === group.id.toString()
                                    ? "border-primary bg-primary/5"
                                    : "border-border hover:border-border/80"
                                )}
                                onClick={() =>
                                  setSelectedGroupId(group.id.toString())
                                }
                              >
                                <span className="text-sm font-medium text-foreground">
                                  {group.name}
                                </span>
                                {selectedGroupId === group.id.toString() && (
                                  <Check className="h-4 w-4 text-secondary" />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                        {/* Scroll indicator */}
                        {groups.length + 1 > 3 && (
                          <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-8 h-1 bg-gradient-to-r from-transparent via-gray-300 to-transparent rounded-full opacity-60"></div>
                        )}
                      </div>

                      {/* Inline Add New Group */}
                    </div>
                    <div className="flex items-center gap-2 px-4">
                      <Input
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                        placeholder="Add a new group"
                        className="flex-1"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && newGroupName.trim()) {
                            handleAddNewGroup();
                          }
                        }}
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleAddNewGroup}
                        disabled={
                          !newGroupName.trim() || createGroupMutation.isPending
                        }
                        className="h-8 w-8 p-0 rounded-full bg-primary "
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Admin Participant Checkbox */}
                  <div className="flex items-start space-x-3 p-4 rounded-lg bg-muted/30 border border-border/50">
                    <Checkbox
                      id="linkAsAdminParticipant"
                      checked={linkAsAdminParticipant}
                      onCheckedChange={(checked) =>
                        setLinkAsAdminParticipant(
                          checked === "indeterminate" ? false : checked
                        )
                      }
                      disabled={hasAdminParticipant}
                    />

                    <Label
                      htmlFor="linkAsAdminParticipant"
                      className={cn(
                        "text-sm font-medium cursor-pointer flex flex-col text-foreground",
                        hasAdminParticipant && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      {t("admin.roomDetail.participant.linkAccount.title")}
                      {hasAdminParticipant && (
                        <span className="block text-xs text-muted-foreground mt-1">
                          {t(
                            "admin.roomDetail.participant.linkAccount.alreadyLinked"
                          )}
                        </span>
                      )}
                    </Label>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3 pt-4">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setDialogOpen(false)}
                      className="flex-1 h-12 text-foreground"
                      disabled={createParticipantMutation.isPending}
                    >
                      {t("admin.roomDetail.participant.cancel")}
                    </Button>
                    <Button
                      type="submit"
                      disabled={createParticipantMutation.isPending}
                      className="flex-1 h-12"
                    >
                      {createParticipantMutation.isPending ? (
                        <>
                          <SwirlingEffectSpinner className="h-5 w-5 mr-2" />
                          {t("admin.roomDetail.participant.adding")}
                        </>
                      ) : (
                        t("admin.roomDetail.actions.addParticipant")
                      )}
                    </Button>
                  </div>
                </form>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* iOS-Style Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="p-0 max-w-sm mx-auto">
          {/* iOS-Style Modal Header */}
          <div className="sticky top-0 z-40 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
            <div className="flex items-center justify-between p-4">
              <h2 className="text-lg font-semibold text-foreground">
                {t("admin.roomDetail.delete.title")}
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteDialogOpen(false)}
                className="h-8 w-8 p-0 rounded-full hover:bg-muted/50 text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* iOS-Style Modal Content */}
          <div className="p-4 space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
                <Trash2 className="h-8 w-8 text-destructive" strokeWidth={1} />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                {t("admin.roomDetail.delete.title")}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t("admin.roomDetail.delete.description")}
              </p>
            </div>

            {/* iOS-Style Action Buttons */}
            <div className="space-y-3">
              <Button
                variant="destructive"
                onClick={deleteRoom}
                className="w-full"
                disabled={deleteRoomMutation.isPending}
              >
                {deleteRoomMutation.isPending ? (
                  <SwirlingEffectSpinner className="h-5 w-5 mr-2" />
                ) : (
                  <span></span>
                )}
                {t("admin.roomDetail.delete.confirm")}
              </Button>
              <Button
                variant="link"
                onClick={() => setDeleteDialogOpen(false)}
                className="w-full h-12 rounded-xl text-foreground"
                disabled={deleteRoomMutation.isPending}
              >
                {t("admin.roomDetail.delete.cancel")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* iOS-Style Menu */}
      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent className="p-0 max-w-sm mx-auto">
          {/* iOS-Style Modal Header */}
          <div className="sticky top-0 z-40 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
            <div className="flex items-center justify-between p-4">
              <h2 className="text-lg font-semibold text-foreground">
                Room Options
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMenuOpen(false)}
                className="h-8 w-8 p-0 rounded-full hover:bg-muted/50 text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* iOS-Style Menu Content */}
          <div className="p-2">
            {/* Edit Option */}
            <Button
              variant="ghost"
              onClick={() => {
                setMenuOpen(false);
                setEditMode(true);
              }}
              className="w-full justify-start h-12 px-4 rounded-xl text-left hover:bg-muted/50 text-foreground"
            >
              <Pencil className="mr-3 h-4 w-4" />
              <span className="font-medium text-foreground">
                {t("admin.roomDetail.menu.edit")}
              </span>
            </Button>

            {/* Delete Option */}
            <Button
              variant="ghost"
              onClick={() => {
                setMenuOpen(false);
                setDeleteDialogOpen(true);
              }}
              className="w-full justify-start h-12 px-4 rounded-xl text-left text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="mr-3 h-4 w-4" />
              <span className="font-medium">
                {t("admin.roomDetail.menu.delete")}
              </span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* iOS-Style Delete Participant Confirmation Dialog */}
      <Dialog
        open={deleteParticipantDialogOpen}
        onOpenChange={setDeleteParticipantDialogOpen}
      >
        <DialogContent className="p-0 max-w-sm mx-auto">
          {/* iOS-Style Modal Header */}
          <div className="sticky top-0 z-40 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
            <div className="flex items-center justify-between p-4">
              <h2 className="text-lg font-semibold text-foreground">
                {t("admin.roomDetail.deleteParticipant.title")}
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteParticipantDialogOpen(false)}
                className="h-8 w-8 p-0 rounded-full hover:bg-muted/50 text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* iOS-Style Modal Content */}
          <div className="p-4 space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
                <Users className="h-8 w-8 text-destructive" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                {t("admin.roomDetail.deleteParticipant.title")}
              </h3>
              <p className="text-sm text-muted-foreground">
                {participantToDelete &&
                  t("admin.roomDetail.deleteParticipant.description", {
                    name: participantToDelete.name,
                  })}
              </p>
            </div>

            {/* iOS-Style Action Buttons */}
            <div className="space-y-3">
              <Button
                variant="destructive"
                onClick={deleteParticipant}
                className="w-full"
                disabled={deleteParticipantMutation.isPending}
              >
                {deleteParticipantMutation.isPending ? (
                  <SwirlingEffectSpinner className="h-5 w-5 mr-2" />
                ) : (
                  <span></span>
                )}
                {t("admin.roomDetail.deleteParticipant.confirm")}
              </Button>
              <Button
                variant="outline"
                onClick={() => setDeleteParticipantDialogOpen(false)}
                className="w-full h-12 rounded-xl"
                disabled={deleteParticipantMutation.isPending}
              >
                {t("admin.roomDetail.deleteParticipant.cancel")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* iOS-Style Delete Group Confirmation Dialog */}
      <Dialog
        open={deleteGroupDialogOpen}
        onOpenChange={setDeleteGroupDialogOpen}
      >
        <DialogContent className="p-0 max-w-sm mx-auto">
          {/* iOS-Style Modal Header */}
          <div className="sticky top-0 z-40 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
            <div className="flex items-center justify-between p-4">
              <h2 className="text-lg font-semibold text-foreground">
                {t("admin.roomDetail.deleteGroup.title")}
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteGroupDialogOpen(false)}
                className="h-8 w-8 p-0 rounded-full hover:bg-muted/50 text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* iOS-Style Modal Content */}
          <div className="p-4 space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
                <Users className="h-8 w-8 text-destructive" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                {t("admin.roomDetail.deleteGroup.title")}
              </h3>
              <p className="text-sm text-muted-foreground">
                {groupToDelete &&
                  t("admin.roomDetail.deleteGroup.description", {
                    name:
                      data?.groups.find(
                        (g) => g.id.toString() === groupToDelete
                      )?.name || "",
                  })}
              </p>
            </div>

            {/* iOS-Style Action Buttons */}
            <div className="space-y-3">
              <Button
                variant="destructive"
                onClick={deleteGroup}
                className="w-full"
                disabled={deleteGroupMutation.isPending}
              >
                {deleteGroupMutation.isPending ? (
                  <SwirlingEffectSpinner className="h-5 w-5 mr-2" />
                ) : (
                  <span></span>
                )}
                {t("admin.roomDetail.deleteGroup.confirm")}
              </Button>
              <Button
                variant="outline"
                onClick={() => setDeleteGroupDialogOpen(false)}
                className="w-full h-12 rounded-xl"
                disabled={deleteGroupMutation.isPending}
              >
                {t("admin.roomDetail.deleteGroup.cancel")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* iOS-Style Rename Dialog */}
      <Dialog open={renameDialogOpen} onOpenChange={setRenameDialogOpen}>
        <DialogContent className="p-0 max-w-sm mx-auto">
          {/* iOS-Style Modal Header */}
          <div className="sticky top-0 z-40 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
            <div className="flex items-center justify-between p-4">
              <h2 className="text-lg font-semibold text-foreground">
                {renameType === "room" &&
                  t("admin.roomDetail.rename.roomTitle")}
                {renameType === "group" &&
                  t("admin.roomDetail.rename.groupTitle")}
                {renameType === "participant" &&
                  t("admin.roomDetail.rename.participantTitle")}
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRenameDialogOpen(false)}
                className="h-8 w-8 p-0 rounded-full hover:bg-muted/50 text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* iOS-Style Modal Content */}
          <div className="p-4 space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Pencil className="h-8 w-8 text-primary" strokeWidth={1} />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                {renameType === "room" &&
                  t("admin.roomDetail.rename.roomTitle")}
                {renameType === "group" &&
                  t("admin.roomDetail.rename.groupTitle")}
                {renameType === "participant" &&
                  t("admin.roomDetail.rename.participantTitle")}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t("admin.roomDetail.rename.description")}
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label
                  htmlFor="newName"
                  className="text-sm font-medium text-foreground"
                >
                  {t("admin.roomDetail.rename.newName")}
                </Label>
                <Input
                  id="newName"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t("admin.roomDetail.rename.placeholder")}
                  className="h-12 rounded-xl"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handleRename();
                    }
                  }}
                />
              </div>
            </div>

            {/* iOS-Style Action Buttons */}
            <div className="space-y-3">
              <Button
                onClick={handleRename}
                disabled={
                  !newName.trim() ||
                  newName.trim() === renameTarget?.currentName
                }
                className="w-full h-12 rounded-xl"
              >
                {updateRoomNameMutation.isPending ||
                updateGroupNameMutation.isPending ||
                updateParticipantNameMutation.isPending ? (
                  <SwirlingEffectSpinner className="h-5 w-5 mr-2" />
                ) : (
                  <span></span>
                )}
                {t("admin.roomDetail.rename.confirm")}
              </Button>
              <Button
                variant="outline"
                onClick={() => setRenameDialogOpen(false)}
                className="w-full h-12 rounded-xl"
                disabled={
                  updateRoomNameMutation.isPending ||
                  updateGroupNameMutation.isPending ||
                  updateParticipantNameMutation.isPending
                }
              >
                {t("admin.roomDetail.rename.cancel")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
