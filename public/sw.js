// Minimal service worker for PWA installation
self.addEventListener('install', (event) => {
  // Skip waiting to activate immediately
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  // Claim all clients to ensure proper PWA behavior
  event.waitUntil(self.clients.claim());
});

// No fetch handler - we don't want any caching
// No sync handler - we don't want offline functionality
// No push handler - we don't want notifications 