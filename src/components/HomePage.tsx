import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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
          <p className="text-muted-foreground">Loading...</p>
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

        {validatedParticipant ? (
          // Welcome Card for validated participant
          <Card className="w-full max-w-md mx-auto">
            <CardHeader className="text-center">
              <CardTitle>Welcome, {validatedParticipant.name}!</CardTitle>
              <CardDescription>
                You're about to join {validatedParticipant.roomName}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Once you enter the room, you'll be able to:
              </p>
              <ul className="text-sm text-muted-foreground list-disc list-inside space-y-2">
                <li>Add your expenses</li>
                <li>See the group's total spending</li>
                <li>Track who owes what</li>
                <li>Get real-time updates</li>
              </ul>
              <Button
                className="w-full"
                onClick={handleEnterRoom}
                disabled={isEntering}
              >
                {isEntering ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Entering...
                  </>
                ) : (
                  <>
                    Enter Room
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
              <CardTitle>Join a Room</CardTitle>
            </CardHeader>
            <CardContent>
              {isValidating ? (
                <div className="text-center py-4">
                  <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    Validating access code...
                  </p>
                </div>
              ) : (
                <form onSubmit={handleJoinRoom} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="code">Access Code</Label>
                    <Input
                      id="code"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="Enter your access code"
                    />
                  </div>
                  {(codeError || validationError) && (
                    <p className="text-sm text-destructive">
                      {codeError || validationError}
                    </p>
                  )}
                  <div className="flex justify-center">
                    <Button type="submit" className="">
                      Join Room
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
                  Recently Joined Rooms
                </div>
                <div
                  data-slot="card-description"
                  className="text-muted-foreground text-sm"
                >
                  Lorem ipsum dolor.
                </div>
              </div>
              <div data-slot="card-content" className="grid gap-4">
                {accessedRooms.map(room => (
                <div className="flex items-center justify-between gap-4" key={room.roomId}>
                  <div className="flex items-center gap-4">
                    <span
                      data-slot="avatar"
                      className="relative flex size-8 shrink-0 overflow-hidden rounded-full border bg-primary/100"
                    ></span>
                    <div className="flex flex-col gap-0.5">
                      <p className="text-sm leading-none font-medium">
                      {room.roomName}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        Joined as {room.participantName}
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" onClick={() => handleAccessRoom(room)}>Join</Button>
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
              <span className="text-sm">Signup or login to create your rooms</span>
              <Button onClick={handleCreateRoom} variant="secondary">
                Create a Room
              </Button>
            </div>
          </footer>
        )}


        {/* Admin Rooms */}
        {user && adminRooms && adminRooms.length > 0 && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="">welcome {user.email}</CardTitle>
              <Button 
                variant="link" 
                size="sm"
                onClick={() => signOut()}
                className="text-muted-foreground hover:text-foreground"
              >
                
                Logout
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
            Create a new Room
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
                {isSignUp ? "Create Account" : "Sign In"}
              </DialogTitle>
              <DialogDescription>
                {isSignUp
                  ? "Create an account to manage your expense sharing rooms"
                  : "Sign in to create and manage rooms"}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>

              {authError && (
                <div className="text-sm text-destructive">{authError}</div>
              )}

              <div className="flex flex-col gap-2">
                <Button type="submit" disabled={authLoading}>
                  {authLoading
                    ? "Loading..."
                    : isSignUp
                    ? "Create Account"
                    : "Sign In"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsSignUp(!isSignUp)}
                >
                  {isSignUp
                    ? "Already have an account? Sign in"
                    : "Don't have an account? Create one"}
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
              <DialogTitle>Create New Room</DialogTitle>
              <DialogDescription>
                Create a new expense sharing room for your group.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateRoomSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="roomName">Room Name</Label>
                <Input
                  id="roomName"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="e.g., Costa Rica Trip, Apartment Bills"
                  required
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setCreateRoomDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={createRoomMutation.isPending}>
                  {createRoomMutation.isPending ? "Creating..." : "Create Room"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Room Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Room</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete "{roomToDelete?.name}"? This
                action cannot be undone and will delete all participants and
                expenses in this room.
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
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={deleteRoom}
                disabled={deleteRoomMutation.isPending}
              >
                {deleteRoomMutation.isPending ? "Deleting..." : "Delete Room"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* PWA Install Drawer */}
        <Drawer open={drawerOpen} onOpenChange={handleDrawerClose}>
          <DrawerContent className="">
            <DrawerHeader className="relative">
              <DrawerTitle>Install ShareSplit</DrawerTitle>
              <DrawerDescription>
                {isIOS
                  ? "Add ShareSplit to your Home Screen for quick access"
                  : "Install ShareSplit as an app for quick access"}
              </DrawerDescription>
              <DrawerClose className="absolute right-2 top-[-18px]">
                <X className="h-4 w-4" />
                <span className="sr-only">Close</span>
              </DrawerClose>
            </DrawerHeader>
            <div className="p-4 space-y-4">
              {isIOS ? (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    To install ShareSplit on your iOS device:
                  </p>
                  <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-2">
                    <li className="flex items-center gap-2">
                      Tap <IOSShareIcon className="h-5 w-5" /> in Safari's menu
                      bar
                    </li>
                    <li className="flex items-center gap-2">
                      Select <IOSAddToHomeIcon className="h-5 w-5" /> Add to
                      Home Screen
                    </li>
                    <li>Tap "Add" to confirm</li>
                  </ol>
                  <p className="text-xs text-muted-foreground/80">
                    Note: Installation only works in Safari browser
                  </p>
                </div>
              ) : (
                <Button className="w-full" onClick={handleInstall}>
                  <Download className="mr-2 h-4 w-4" />
                  Install App
                </Button>
              )}
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    </div>
  );
}
