# PWA User Journey Fixes

## Problem Overview

The original PWA implementation had several critical user experience issues:

1. **Session Loss**: Users who accessed their room via browser, then installed the PWA would lose their authentication when opening the installed app
2. **Link Handling**: New access links would continue opening in browser instead of the installed PWA
3. **Token Invalidation**: Once a token was used in browser, it couldn't be reused in the PWA

## Solutions Implemented

### 1. Session Transfer System

**Components:**
- `PWASessionBridge` - Detects PWA context and manages session transfers
- `TransferToPWAButton` - Allows users to create transfer links from browser
- `useCreateSessionTransfer()` - Hook to create session transfer tokens
- `useValidateSessionTransfer()` - Hook to validate and consume transfer tokens

**How it works:**
1. When user is logged in browser, they see a "Transfer to App" button
2. Clicking creates a temporary transfer token (expires in 10 minutes)
3. Transfer URL opens in PWA with token parameter
4. PWA automatically validates token and transfers session
5. User is logged in to PWA with full session state

**Security features:**
- Transfer tokens expire in 10 minutes
- Tokens are single-use and cleaned up after consumption
- Original access tokens are validated before transfer

### 2. PWA Detection and Guidance

**Features:**
- Automatic detection of PWA vs browser context
- Welcome screen for new PWA users with clear guidance
- Two-path onboarding: use access link OR transfer from browser
- Smart prompts only when needed (PWA context + no session)

### 3. Enhanced Manifest Configuration

**PWA Link Handling:**
```json
{
  "capture_links": "existing-client-navigate",
  "launch_handler": {
    "client_mode": "navigate-existing"
  },
  "protocol_handlers": [
    {
      "protocol": "web+sharesplit",
      "url": "/access/%s"
    }
  ]
}
```

**Benefits:**
- Access links open in installed PWA (Chrome/Edge full support)
- Consistent app experience across platforms
- Better integration with OS sharing systems

### 4. Token Reuse System

**New mutation:**
- `useEnableTokenReuse()` - Allows tokens to be reused for PWA scenarios

**Implementation:**
- Admins can enable token reuse for participants experiencing PWA issues
- Tokens can be "reset" to unused state for legitimate PWA transfers
- Maintains security while fixing broken user flows

## User Flow (Fixed)

### First-Time Access
1. User receives access link via email/text
2. Opens link in mobile browser
3. Sees welcome page with room information
4. Clicks "Enter Room" (token marked as used)
5. Accesses room successfully

### PWA Installation & Transfer
1. User sees install prompt or manually installs PWA
2. Notices "Transfer to App" button in browser
3. Clicks button to generate transfer link
4. Opens transfer link (automatically opens in PWA)
5. Session automatically transfers to PWA
6. User continues with full room access in PWA

### Subsequent Access
1. New access links automatically open in installed PWA
2. User maintains session consistency
3. No need for manual transfers

## Cross-Platform Support

### Android (Chrome/Edge)
- ✅ Full PWA link handling support
- ✅ Access links open in installed app
- ✅ Seamless session transfers

### iOS (Safari)
- ⚠️ Partial PWA support (no capture_links)
- ✅ Manual session transfer works
- ✅ Install prompts and guidance

### Desktop (Chrome/Edge)
- ✅ Full PWA support
- ✅ Link handling and transfers
- ✅ Complete feature set

## Technical Implementation

### Session Transfer Flow
```typescript
// 1. Create transfer token in browser
const transferData = await createSessionTransfer(accessToken)

// 2. Store in localStorage with expiration
      localStorage.setItem(`shareSplit_transfer_${token}`, JSON.stringify(data))

// 3. Open transfer URL in PWA
window.open(`${origin}/?transfer=${token}`)

// 4. PWA validates and consumes token
const sessionData = await validateSessionTransfer(token)

// 5. Auto-login user in PWA
setParticipant(sessionData.participant_id, sessionData.room_id, ...)
```

### PWA Detection
```typescript
// Detect standalone mode
const isStandalone = window.matchMedia('(display-mode: standalone)').matches
const isWebApp = 'standalone' in navigator && navigator.standalone

// Show appropriate UI based on context
if (isStandalone && !participantId) {
  showTransferPrompt()
}
```

## Testing Instructions

### Browser to PWA Transfer
1. Open room in browser on mobile device
2. Install PWA from browser menu
3. Look for "Transfer to App" button in room header
4. Click button and copy generated URL
5. Open URL (should launch PWA)
6. Verify session transfers automatically

### Access Link Handling
1. Generate new access link for participant
2. Send link via text/email to mobile device with PWA installed
3. Click link - should open in PWA, not browser
4. Test on different platforms (Android, iOS, Desktop)

### Error Scenarios
1. Test expired transfer tokens (>10 minutes)
2. Test invalid transfer tokens
3. Test PWA without existing session
4. Verify error messages and recovery flows

## Future Enhancements

### Possible Improvements
1. **Background Sync**: Sync room data when offline
2. **Push Notifications**: Alert users of new expenses
3. **Native Sharing**: Better integration with OS share APIs
4. **Biometric Auth**: Optional fingerprint/face unlock
5. **Deep Linking**: Custom URL schemes (sharesplit://room/123)

### Known Limitations
1. iOS Safari has limited PWA support
2. Some older browsers don't support all PWA features
3. Transfer tokens require manual copying on some platforms

## Security Considerations

### Transfer Token Security
- Short expiration (10 minutes)
- Single-use tokens that self-destruct
- Validation of original access tokens before transfer
- localStorage cleanup after successful transfer

### Access Token Protection
- Tokens remain single-use for security
- Token reuse only enabled when explicitly needed
- Admin controls for token management
- Session validation on every transfer

This implementation solves the broken PWA user journey while maintaining security and providing a smooth cross-platform experience. 