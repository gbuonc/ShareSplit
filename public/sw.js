// Minimal service worker for PWA installation
self.addEventListener('install', (event) => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim())
})

// Handle resume for iOS PWA
self.addEventListener('fetch', (event) => {
  // Check if this is an iOS PWA
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream
  const isPWA = window.navigator.standalone

  if (isIOS && isPWA) {
    // Dispatch resume event when the app comes back from background
    clients.matchAll().then((clients) => {
      clients.forEach((client) => {
        client.postMessage({ type: 'resume' })
      })
    })
  }
})

// No fetch handler - we don't want any caching
// No sync handler - we don't want offline functionality
// No push handler - we don't want notifications 