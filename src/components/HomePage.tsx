import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useLanguage } from "@/hooks/useLanguage";
import { useParticipant } from "@/contexts/ParticipantContext";
import { useAuth } from "@/hooks/useAuth";
import { useAdminRooms } from "@/hooks/useRoomData";
import { useCreateRoom, useDeleteRoom } from "@/hooks/useMutations";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerClose,
} from "@/components/ui/drawer";
import {
  Users,
  Coins,
  Trash2,
  Download,
  X,
  Loader2,
  ArrowRight,
  LogOut,
} from "lucide-react";
import { IOSShareIcon, IOSAddToHomeIcon } from "@/components/ui/ios-icons";
import { canInstallPWA } from "@/lib/utils";
import type { BeforeInstallPromptEvent } from "@/types/pwa";
import type { AccessedRoom } from "@/types/participant";
import { useQueryClient } from "@tanstack/react-query";

interface AdminRoom {
  id: number;
  name: string;
  created_at: string;
  participant_count: number;
  total_expenses: number;
}

interface ParticipantWithRoom {
  id: number;
  name: string;
  access_token: string;
  token_used: boolean;
  room: {
    id: number;
    name: string;
  };
}

interface ValidatedParticipant {
  id: number;
  name: string;
  roomId: number;
  roomName: string;
  token: string;
}

export default function HomePage() {
  const { t } = useTranslation();
  const { currentLanguage, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const { user, signIn, signUp, signOut } = useAuth();
  const {
    participantId,
    roomId,
    accessedRooms,
    isLoading: participantLoading,
    setParticipant,
  } = useParticipant();
  const { data: adminRooms, isLoading: adminRoomsLoading } = useAdminRooms(
    user?.id
  );
  const createRoomMutation = useCreateRoom();
  const deleteRoomMutation = useDeleteRoom();
  const queryClient = useQueryClient();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [newRoomName, setNewRoomName] = useState("");
  const [createRoomDialogOpen, setCreateRoomDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<AdminRoom | null>(null);

  // Auth state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authDialogOpen, setAuthDialogOpen] = useState(false);

  // Access validation state
  const [isValidating, setIsValidating] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [validatedParticipant, setValidatedParticipant] =
    useState<ValidatedParticipant | null>(null);
  const [isEntering, setIsEntering] = useState(false);

  // Detect device type
  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const isAndroid = /Android/.test(navigator.userAgent);

  const [hasDrawerBeenDismissed, setHasDrawerBeenDismissed] = useState(() => {
    return sessionStorage.getItem("pwa_drawer_dismissed") === "true";
  });

  // Show install prompt for iOS devices
  useEffect(() => {
    if (isIOS && canInstallPWA() && !hasDrawerBeenDismissed) {
      setShowInstallPrompt(true);
    }
  }, [isIOS, hasDrawerBeenDismissed]);

  // Handle PWA installation prompt
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      setDeferredPrompt(e);
      if (canInstallPWA() && !hasDrawerBeenDismissed) {
        setShowInstallPrompt(true);
      }
    };

    if (isAndroid || (!isIOS && !isAndroid)) {
      window.addEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt as EventListener
      );
    }

    return () => {
      if (isAndroid || (!isIOS && !isAndroid)) {
        window.removeEventListener(
          "beforeinstallprompt",
          handleBeforeInstallPrompt as EventListener
        );
      }
    };
  }, [isAndroid, isIOS, hasDrawerBeenDismissed]);

  // Show install drawer after delay
  useEffect(() => {
    if (showInstallPrompt && !hasDrawerBeenDismissed) {
      const timer = setTimeout(() => {
        setDrawerOpen(true);
      }, 500);
      return () => clearTimeout(timer);
    } else {
      setDrawerOpen(false);
    }
  }, [showInstallPrompt, hasDrawerBeenDismissed]);

  // Handle drawer close
  const handleDrawerClose = () => {
    setDrawerOpen(false);
    setHasDrawerBeenDismissed(true);
    sessionStorage.setItem("pwa_drawer_dismissed", "true");
  };

  // Handle PWA installation
  const handleInstall = async () => {
    if (!isIOS && deferredPrompt) {
      await deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === "accepted") {
        setShowInstallPrompt(false);
        setHasDrawerBeenDismissed(true);
        sessionStorage.setItem("pwa_drawer_dismissed", "true");
      }
      setDeferredPrompt(null);
    }
  };

  // Pre-fill join code from hashbang (for PWA/sessionless onboarding)
  useEffect(() => {
    if (!code && window.location.hash) {
      // Accept only numeric, alphanumeric, or UUID codes, e.g. #1234567 or #abcDEF12 or #d3b99807-d2ee-4594-84f5-37bf6f96e2b8
      const hash = window.location.hash.replace(/^#/, "");
      if (/^[a-zA-Z0-9-]{6,}$/.test(hash)) {
        setCode(hash);
      }
    }
  }, [code]);

  useEffect(() => {
    // Wait for localStorage loading to complete
    if (participantLoading) return;

    // If user already has a participant session, redirect to room
    if (participantId && roomId) {
      navigate("/room");
      return;
    }
  }, [participantId, roomId, participantLoading, navigate]);

  // Validate access token from hashbang
  useEffect(() => {
    const validateHashbangToken = async () => {
      if (!window.location.hash) return;

      const token = window.location.hash.replace(/^#/, "");
      if (!/^[a-zA-Z0-9-]{6,}$/.test(token)) return;

      setIsValidating(true);
      setValidationError("");

      try {
        // Try to validate the token
        const { data: participant, error: checkError } = await supabase
          .from("participants")
          .select(
            `
            id,
            name,
            access_token,
            token_used,
            room:rooms (
              id,
              name
            )
          `
          )
          .eq("access_token", token)
          .single<ParticipantWithRoom>();

        if (checkError || !participant) {
          setValidationError("Invalid access code");
          setIsValidating(false);
          return;
        }

        if (participant.token_used) {
          setValidationError("This access code has already been used");
          setIsValidating(false);
          return;
        }

        // Store validated participant data
        setValidatedParticipant({
          id: participant.id,
          name: participant.name,
          roomId: participant.room.id,
          roomName: participant.room.name,
          token: token,
        });

        // Clear hash from URL
        window.location.hash = "";

        setIsValidating(false);
      } catch (error) {
        console.error("Error validating access code:", error);
        setValidationError("Failed to validate access code");
        setIsValidating(false);
      }
    };

    validateHashbangToken();
  }, []);

  const handleEnterRoom = async () => {
    if (!validatedParticipant) return;

    setIsEntering(true);
    setValidationError("");

    try {
      // Mark token as used with optimistic locking
      const { error: updateError } = await supabase
        .from("participants")
        .update({ token_used: true })
        .eq("id", validatedParticipant.id)
        .eq("access_token", validatedParticipant.token)
        .eq("token_used", false);

      if (updateError) {
        // Double-check if token was used by another session
        const { data: refreshCheck, error: refreshError } = await supabase
          .from("participants")
          .select("token_used")
          .eq("id", validatedParticipant.id)
          .single();

        if (refreshError || (refreshCheck && refreshCheck.token_used)) {
          setValidationError("This access code has already been used");
          setIsEntering(false);
          return;
        }

        setValidationError("Failed to activate access code");
        setIsEntering(false);
        return;
      }

      // Invalidate all relevant caches
      queryClient.invalidateQueries({ queryKey: ["validate-token"] });
      queryClient.invalidateQueries({
        queryKey: ["room", validatedParticipant.roomId.toString()],
      });
      queryClient.invalidateQueries({ queryKey: ["participant-data"] });
      queryClient.invalidateQueries({ queryKey: ["admin-rooms"] });

      // Set participant context and navigate to room
      await setParticipant(
        validatedParticipant.id,
        validatedParticipant.roomId,
        validatedParticipant.name,
        validatedParticipant.token,
        validatedParticipant.roomName
      );
      navigate("/room");
    } catch (error) {
      console.error("Error entering room:", error);
      setValidationError("Failed to enter room");
      setIsEntering(false);
    }
  };

  // Show loading while context initializes
  if (participantLoading || adminRoomsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setCodeError("Please enter your access code.");
      return;
    }

    // Extract token from full URL if pasted
    let token = code.trim();
    try {
      const url = new URL(token);
      const pathParts = url.pathname.split("/");
      token = pathParts[pathParts.length - 1];
    } catch {
      // Not a URL, use the code as is
    }

    setCodeError("");
    navigate(`/access/${token}`);
  };

  const handleCreateRoom = () => {
    if (!user) {
      setAuthDialogOpen(true);
      return;
    }
    setCreateRoomDialogOpen(true);
  };

  const handleAccessRoom = async (room: AccessedRoom) => {
    // Set the participant context with stored data
    await setParticipant(
      room.participantId,
      room.roomId,
      room.participantName,
      room.accessToken,
      room.roomName
    );

    // Navigate directly to the room
    navigate("/room");
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");

    try {
      const { error } = isSignUp
        ? await signUp(email, password)
        : await signIn(email, password);

      if (error) {
        setAuthError(error.message);
      } else {
        setAuthDialogOpen(false);
        setEmail("");
        setPassword("");
      }
    } catch {
      setAuthError("An unexpected error occurred");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCreateRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newRoomName.trim()) return;

    try {
      await createRoomMutation.mutateAsync({
        name: newRoomName.trim(),
        admin_id: user.id,
      });

      setNewRoomName("");
      setCreateRoomDialogOpen(false);
    } catch (error) {
      console.error("Error creating room:", error);
    }
  };

  const handleDeleteClick = (e: React.MouseEvent, room: AdminRoom) => {
    e.stopPropagation();
    setRoomToDelete(room);
    setDeleteDialogOpen(true);
  };

  const deleteRoom = async () => {
    if (!roomToDelete) return;

    try {
      await deleteRoomMutation.mutateAsync(roomToDelete.id);
      setDeleteDialogOpen(false);
      setRoomToDelete(null);
    } catch (error) {
      console.error("Error deleting room:", error);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 flex flex-col gap-4">
        {/* App Logo */}
        <div className="text-center">
          <div className="w-20 h-20 bg-accent/90 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">ShareSplit</span>
          </div>
        </div>

        {/* Language Selection */}
        <div className="flex items-center justify-end gap-4 text-sm">
          <button
            onClick={() => setLanguage('en')}
            className={`hover:text-primary transition-colors ${currentLanguage === 'en' ? 'text-primary font-medium' : 'text-muted-foreground'}`}
            aria-label={t('header.switchToEnglish')}
          >
            EN
          </button>
          <span className="text-muted-foreground">|</span>
          <button
            onClick={() => setLanguage('it')}
            className={`hover:text-primary transition-colors ${currentLanguage === 'it' ? 'text-primary font-medium' : 'text-muted-foreground'}`}
            aria-label={t('header.switchToItalian')}
          >
            IT
          </button>
        </div>

        {validatedParticipant ? (
          // Welcome Card for validated participant
          <Card className="w-full max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>{t('welcome.title', { name: validatedParticipant.name })}</CardTitle>
              <CardDescription>
                {t('welcome.aboutToJoin', { roomName: validatedParticipant.roomName })}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {t('welcome.features.title')}
              </p>
              <ul className="text-sm text-muted-foreground list-disc list-inside space-y-2">
                <li>{t('welcome.features.addExpenses')}</li>
                <li>{t('welcome.features.seeSpending')}</li>
                <li>{t('welcome.features.trackBalances')}</li>
                <li>{t('welcome.features.realTime')}</li>
              </ul>
              <Button
                className="w-full"
                onClick={handleEnterRoom}
                disabled={isEntering}
              >
                {isEntering ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t('common.entering')}
                  </>
                ) : (
                  <>
                    {t('common.enterRoom')}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
              {validationError && (
                <p className="text-sm text-destructive text-center">
                  {validationError}
                </p>
              )}
            </CardContent>
          </Card>
        ) : (
          // Join Room Card
          <Card className="w-full max-w-xl mx-auto">
            <CardHeader>
              <CardTitle>{t('joinRoom.title')}</CardTitle>
            </CardHeader>
            <CardContent>
              {isValidating ? (
                <div className="text-center py-4">
                  <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    {t('common.validating')}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleJoinRoom} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="code">{t('joinRoom.accessCode')}</Label>
                    <Input
                      id="code"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder={t('joinRoom.accessCodePlaceholder')}
                    />
                  </div>
                  {(codeError || validationError) && (
                    <p className="text-sm text-destructive">
                      {codeError || validationError}
                    </p>
                  )}
                  <div className="flex justify-center">
                    <Button type="submit">
                      {t('joinRoom.joinButton')}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        )}


        {/* Accessed rooms list */}
        {accessedRooms.length > 0 && (
          <>
            <div data-slot="card" className="mx-4 my-4 w-full max-w-xl mx-auto">
              <div data-slot="card-header" className="mb-4">
                <div
                  data-slot="card-title"
                  className="leading-none font-semibold"
                >
                  {t('recentRooms.title')}
                </div>
              </div>
              <div data-slot="card-content" className="grid gap-2">
                {accessedRooms.map((room) => (
                  <div className="bg-muted after:bg-primary/70 relative rounded-md p-2 pl-6 text-sm after:absolute after:inset-y-2 after:left-2 after:w-1 after:rounded-full" key={room.roomId}>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">{room.roomName}</div>
                      <div className="text-muted-foreground text-xs">
                        {t('recentRooms.joinedAs', { name: room.participantName })}
                      </div> 
                    </div>
                  <Button variant="ghost" onClick={() => handleAccessRoom(room)}>
                    {t('common.join')}
                  </Button>
                  </div>
                </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Create Room CTA */}
        {!user && (
          <footer className="fixed bottom-0 left-0 w-full bg-white border-t z-50">
            <div className="flex flex-col md:flex-row items-center justify-between px-4 py-3 max-w-2xl mx-auto gap-2">
              <span className="text-sm">
                {t('createRoom.cta')}
              </span>
              <Button onClick={handleCreateRoom} variant="secondary">
                {t('home.createRoom')}
              </Button>
            </div>
          </footer>
        )}

        {/* Admin Rooms */}
        {user && adminRooms && adminRooms.length > 0 && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">
                {t('common.loggedInAs', { email: user.email })}
              </CardTitle>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => signOut()}
                className="text-muted-foreground hover:text-foreground"
              >
                <LogOut className="h-4 w-4 mr-2" />
                {t('common.signOut')}
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {adminRooms.map((room) => (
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
                          <Coins className="h-3 w-3 mr-1" />$
                          {room.total_expenses.toFixed(2)}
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
                {/* Create Room CTA */}
                <Button
                  onClick={handleCreateRoom}
                  variant="secondary"
                  className=""
                >
                  {t('home.createRoom')}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Auth Dialog */}
        <Dialog open={authDialogOpen} onOpenChange={setAuthDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {t(isSignUp ? 'auth.signUp' : 'auth.signIn')}
              </DialogTitle>
              <DialogDescription>
                {t(isSignUp ? 'auth.signUpDescription' : 'auth.signInDescription')}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">{t('common.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('auth.emailPlaceholder')}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">{t('common.password')}</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('auth.passwordPlaceholder')}
                  required
                />
              </div>

              {authError && (
                <div className="text-sm text-destructive">{authError}</div>
              )}

              <div className="flex flex-col gap-2">
                <Button type="submit" disabled={authLoading}>
                  {authLoading
                    ? t('common.loading')
                    : t(isSignUp ? 'auth.signUp' : 'auth.signIn')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsSignUp(!isSignUp)}
                >
                  {t(isSignUp ? 'auth.alreadyHaveAccount' : 'auth.dontHaveAccount')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Create Room Dialog */}
        <Dialog
          open={createRoomDialogOpen}
          onOpenChange={setCreateRoomDialogOpen}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('room.create.title')}</DialogTitle>
              <DialogDescription>
                {t('room.create.description')}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateRoomSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="roomName">{t('home.roomName')}</Label>
                <Input
                  id="roomName"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder={t('home.roomNamePlaceholder')}
                  required
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setCreateRoomDialogOpen(false)}
                >
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={createRoomMutation.isPending}>
                  {createRoomMutation.isPending 
                    ? t('room.create.creating')
                    : t('common.create')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Room Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('room.delete.title')}</DialogTitle>
              <DialogDescription>
                {t('room.delete.description', { roomName: roomToDelete?.name })}
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end space-x-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setDeleteDialogOpen(false);
                  setRoomToDelete(null);
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button
                variant="destructive"
                onClick={deleteRoom}
                disabled={deleteRoomMutation.isPending}
              >
                {deleteRoomMutation.isPending 
                  ? t('room.delete.deleting')
                  : t('common.delete')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* PWA Install Drawer */}
        <Drawer open={drawerOpen} onOpenChange={handleDrawerClose}>
          <DrawerContent className="">
            <DrawerHeader className="relative">
              <DrawerTitle>{t('pwa.install.title')}</DrawerTitle>
              <DrawerDescription>
                {t(`pwa.install.description.${isIOS ? 'ios' : 'other'}`)}
              </DrawerDescription>
              <DrawerClose className="absolute right-2 top-[-18px]">
                <X className="h-4 w-4" />
                <span className="sr-only">{t('common.close')}</span>
              </DrawerClose>
            </DrawerHeader>
            <div className="p-4 space-y-4">
              {isIOS ? (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    {t('pwa.install.iosInstructions.title')}
                  </p>
                  <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-2">
                    <li className="flex items-center gap-2">
                      {t('pwa.install.iosInstructions.step1')}
                      <IOSShareIcon className="h-5 w-5" />
                    </li>
                    <li className="flex items-center gap-2">
                      {t('pwa.install.iosInstructions.step2')}
                      <IOSAddToHomeIcon className="h-5 w-5" />
                    </li>
                    <li>{t('pwa.install.iosInstructions.step3')}</li>
                  </ol>
                  <p className="text-xs text-muted-foreground/80">
                    {t('pwa.install.iosInstructions.note')}
                  </p>
                </div>
              ) : (
                <Button className="w-full" onClick={handleInstall}>
                  <Download className="mr-2 h-4 w-4" />
                  {t('pwa.install.installButton')}
                </Button>
              )}
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    </div>
  );
}
