# PWA Installation Features

## Overview
ShareSplit now includes comprehensive Progressive Web App (PWA) installation features to provide users with a native app-like experience.

## Participant Access Flow

### New Courtesy Welcome Page
When users click an access link, they now see a welcoming courtesy page before entering the room:

1. **Token Validation**: Validates the access token without marking it as used
2. **Welcome Page**: Shows personalized greeting with:
   - Participant name
   - Room name they're joining
   - Group name (if applicable)
   - Overview of features they can use
   - Single "Enter Room" button
3. **Token Activation**: Only when user clicks "Enter Room" is the token marked as used
4. **Room Entry**: User is then taken to the actual room page

### User Experience Flow
1. User receives and clicks access link
2. **NEW**: Courtesy page appears with personalized welcome message
3. User reads information and clicks "Enter Room"
4. Token gets invalidated and user enters the room
5. Install drawer appears after 3 seconds (if app not installed)

### Implementation Details
- Component: `src/components/participant/ParticipantWelcome.tsx`
- Hook: `useValidateToken()` in `src/hooks/useParticipantData.ts`
- Updated: `src/components/participant/ParticipantAccess.tsx`

## Install Drawer on Participant Room

### Feature Description
- **Auto-appearing Bottom Drawer**: Appears after 3 seconds when users access a room via access link
- **Smart Detection**: Only shows if the app is not already installed
- **Session Management**: Shows only once per browser session to avoid annoyance
- **Cross-Platform Support**: Works on both iOS and Android/Desktop

### Implementation Details
- Component: `src/components/ui/install-drawer.tsx`
- Used in: `src/components/participant/ParticipantRoom.tsx`
- Uses Radix UI Sheet component for smooth bottom drawer animation
- Integrates with existing PWA install prompt system

### User Experience
1. User clicks access link to join room
2. **NEW**: Sees courtesy welcome page first
3. User clicks "Enter Room" to proceed
4. After 3 seconds, if app not installed, bottom drawer slides up
5. Android/Desktop: Shows "Install App" button triggering native install prompt
6. iOS: Shows step-by-step instructions for adding to home screen
7. Users can dismiss with "Maybe later" button
8. Won't show again in same session if dismissed

## Access Links in Installed App

### PWA Manifest Enhancements
To ensure access links open in the installed app rather than the browser:

```json
{
  "capture_links": "existing-client-navigate",
  "launch_handler": {
    "client_mode": "navigate-existing"
  },
  "scope": "/",
  "shortcuts": [
    {
      "name": "Join Room",
      "url": "/access"
    }
  ]
}
```

### How It Works
- `capture_links`: Tells the browser to open matching URLs in the installed PWA
- `launch_handler`: Ensures new navigations go to existing app window
- `scope`: Defines which URLs are handled by the PWA
- Modern browsers will redirect matching links to the installed app

### Browser Support
- **Chrome/Edge**: Full support for link capturing
- **Safari**: Partial support, users may need to manually open links in app
- **Firefox**: Limited PWA support

## Enhanced Security & UX

### Token Usage Protection
- **Courtesy Page**: Tokens are validated but not marked as used until user explicitly enters room
- **Single Use**: Tokens can only be used once, preventing unauthorized access
- **Clear Messaging**: Users see exactly what room and role they're joining
- **Graceful Errors**: Proper error handling for invalid, expired, or already-used tokens

## Installation Benefits Shown to Users
- Faster loading and better performance
- Works offline for viewing existing data
- Quick access from home screen
- Full-screen experience without browser UI

## Technical Notes
- Install prompt handling in `src/main.tsx`
- Session storage used to prevent repeated prompts
- Detects iOS devices for platform-specific instructions
- Integrates with existing service worker setup
- Token validation uses React Query for proper error handling and caching

## Testing
To test the full flow:
1. Use a mobile device or desktop browser that supports PWA installation
2. Access a room via participant access link
3. Verify courtesy page appears with correct participant/room/group info
4. Click "Enter Room" to proceed
5. Wait 3 seconds for install drawer to appear
6. Test install functionality and dismiss behavior 