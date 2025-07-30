# PWA Icon Setup and Configuration

## Overview

This document describes the PWA (Progressive Web App) icon setup for ShareSplit, including favicon, splash screen, and platform-specific icons.

## Icon Structure

### Web Icons (`/public/icons/web/`)
- `favicon.ico` - Traditional favicon for browsers
- `icon-192.png` - Standard PWA icon (192x192)
- `icon-192-maskable.png` - Maskable icon for adaptive icons
- `icon-512.png` - Large PWA icon (512x512)
- `icon-512-maskable.png` - Large maskable icon
- `apple-touch-icon.png` - iOS home screen icon

### iOS Icons (`/public/icons/ios/`)
- Various sizes for iOS app icons (20px to 1024px)
- Includes iPad and CarPlay specific sizes
- `Contents.json` for Xcode integration

### Android Icons (`/public/icons/android/`)
- Organized in `res/mipmap-*` folders for different densities
- `play_store_512.png` for Google Play Store

## Configuration Files

### 1. Manifest.json
```json
{
  "icons": [
    {
      "src": "/icons/web/favicon.ico",
      "sizes": "16x16 32x32",
      "type": "image/x-icon"
    },
    {
      "src": "/icons/web/icon-192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icons/web/icon-192-maskable.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "maskable"
    },
    {
      "src": "/icons/web/icon-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icons/web/icon-512-maskable.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    }
  ]
}
```

### 2. Index.html
```html
<!-- Favicon and Icons -->
<link rel="icon" href="/icons/web/favicon.ico" sizes="any" />
<link rel="apple-touch-icon" href="/icons/web/apple-touch-icon.png" />

<!-- Splash Screen Icons for iOS -->
<link rel="apple-touch-startup-image" href="/icons/web/icon-512.png" media="(device-width: 320px) and (device-height: 568px) and (-webkit-device-pixel-ratio: 2)" />
<!-- ... more device-specific splash screens ... -->
```

### 3. Browserconfig.xml
```xml
<?xml version="1.0" encoding="utf-8"?>
<browserconfig>
    <msapplication>
        <tile>
            <square150x150logo src="/icons/web/icon-192.png"/>
            <TileColor>#ffffff</TileColor>
        </tile>
    </msapplication>
</browserconfig>
```

## Splash Screen Configuration

### CSS Styling (`src/splash-screen.css`)
- White background (`#ffffff`) to match PWA theme
- Responsive design for different screen sizes
- iOS and Android specific optimizations
- Smooth fade-out transition

### JavaScript Integration (`src/main.tsx`)
- Creates splash screen on app initialization
- Shows app icon, title, and loading spinner
- Automatically hides after app loads
- Error handling for failed initialization

## Service Worker Configuration

### Caching Strategy (`public/sw.js`)
- Caches essential icons and manifest
- Provides offline fallback for icons
- Handles push notifications with proper icons
- Background sync support

## Platform-Specific Features

### iOS
- Uses `apple-touch-icon.png` for home screen
- Multiple splash screen sizes for different devices
- Proper status bar styling
- Touch callout disabled for better UX

### Android
- Adaptive icons with maskable variants
- Different densities (mdpi, hdpi, xhdpi, etc.)
- Play Store icon requirements
- Material Design icon guidelines

### Windows
- Tile color set to white (`#ffffff`)
- Square logo for Windows tiles
- Proper browserconfig.xml configuration

## Testing

### PWA Installation
1. Open Chrome DevTools
2. Go to Application tab
3. Check Manifest section
4. Verify all icons are loaded correctly

### Splash Screen Testing
1. Install the PWA
2. Launch from home screen
3. Verify white background and smooth transition
4. Test on different devices and orientations

### Icon Validation
```bash
# Check if all icons are accessible
curl -I https://your-domain.com/icons/web/icon-192.png
curl -I https://your-domain.com/icons/web/favicon.ico
```

## Best Practices

### Icon Design
- Use consistent design language
- Ensure good contrast on white background
- Test at different sizes
- Include maskable variants for Android

### Performance
- Optimize PNG files for web
- Use appropriate sizes for each context
- Implement proper caching strategies
- Minimize splash screen duration

### Accessibility
- Provide alt text for icons
- Ensure sufficient color contrast
- Support high contrast modes
- Test with screen readers

## Troubleshooting

### Common Issues

1. **Icons not showing in PWA**
   - Check file paths in manifest.json
   - Verify icons are accessible via HTTP
   - Clear browser cache and reinstall PWA

2. **Splash screen not appearing**
   - Check CSS is loaded correctly
   - Verify JavaScript initialization
   - Test on actual device (not just simulator)

3. **Favicon not updating**
   - Clear browser cache
   - Check favicon.ico file exists
   - Verify HTML link tags

4. **iOS icons not working**
   - Ensure apple-touch-icon is properly linked
   - Check iOS-specific meta tags
   - Test on actual iOS device

### Debug Commands
```bash
# Check icon accessibility
ls -la public/icons/web/

# Validate manifest
npx pwa-asset-generator --help

# Test service worker
npx workbox-cli generateSW
```

## Future Enhancements

1. **Dynamic Icons**
   - Generate icons based on user preferences
   - Support for custom themes
   - Seasonal icon variations

2. **Advanced Splash Screens**
   - Branded loading animations
   - Progress indicators
   - Custom loading messages

3. **Platform Optimization**
   - Native app-like experiences
   - Platform-specific features
   - Enhanced offline capabilities 