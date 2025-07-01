const CACHE_NAME = 'splitex-v1';
const STATIC_CACHE_NAME = 'splitex-static-v1';
const DYNAMIC_CACHE_NAME = 'splitex-dynamic-v1';

// Files to cache for offline functionality
const STATIC_FILES = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  // Add other critical assets here
];

// Install event - cache static files
self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME)
      .then((cache) => {
        console.log('Service Worker: Caching static files');
        return cache.addAll(STATIC_FILES);
      })
      .then(() => {
        console.log('Service Worker: Static files cached');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('Service Worker: Cache failed:', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== STATIC_CACHE_NAME && cacheName !== DYNAMIC_CACHE_NAME) {
              console.log('Service Worker: Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('Service Worker: Activated');
        return self.clients.claim();
      })
  );
});

// Helper function to check if request can be cached
function canCacheRequest(request) {
  const url = new URL(request.url);
  
  // Only cache http/https requests
  if (!url.protocol.startsWith('http')) {
    return false;
  }
  
  // Skip chrome extension requests
  if (url.protocol === 'chrome-extension:') {
    return false;
  }
  
  // Skip other browser extension schemes
  if (url.protocol === 'moz-extension:' || url.protocol === 'safari-extension:') {
    return false;
  }
  
  // Skip data URLs
  if (url.protocol === 'data:') {
    return false;
  }
  
  return true;
}

// Fetch event - serve cached content when offline
self.addEventListener('fetch', (event) => {
  const { request } = event;
  
  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }
  
  // Skip requests that can't be cached
  if (!canCacheRequest(request)) {
    return;
  }

  // Handle navigation requests (HTML pages)
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match('/')
        .then((response) => {
          return response || fetch(request);
        })
        .catch(() => {
          return caches.match('/');
        })
    );
    return;
  }

  // Handle API requests with network-first strategy
  if (request.url.includes('/rest/v1/') || request.url.includes('supabase')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Clone the response before caching
          const responseClone = response.clone();
          
          if (response.status === 200) {
            caches.open(DYNAMIC_CACHE_NAME)
              .then((cache) => {
                cache.put(request, responseClone).catch((error) => {
                  console.log('Service Worker: Failed to cache API response:', error);
                });
              });
          }
          
          return response;
        })
        .catch(() => {
          // If network fails, try to serve from cache
          return caches.match(request);
        })
    );
    return;
  }

  // Handle static assets with cache-first strategy
  event.respondWith(
    caches.match(request)
      .then((response) => {
        if (response) {
          return response;
        }
        
        return fetch(request)
          .then((response) => {
            // Clone the response before caching
            const responseClone = response.clone();
            
            if (response.status === 200) {
              caches.open(DYNAMIC_CACHE_NAME)
                .then((cache) => {
                  cache.put(request, responseClone).catch((error) => {
                    console.log('Service Worker: Failed to cache static asset:', error);
                  });
                });
            }
            
            return response;
          });
      })
      .catch(() => {
        // For images, return a placeholder if offline
        if (request.destination === 'image') {
          return new Response(
            '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="#f3f4f6"/><text x="50%" y="50%" text-anchor="middle" dy=".3em" fill="#9ca3af">Offline</text></svg>',
            { headers: { 'Content-Type': 'image/svg+xml' } }
          );
        }
      })
  );
});

// Background sync for offline actions (if needed)
self.addEventListener('sync', (event) => {
  console.log('Service Worker: Background sync:', event.tag);
  
  if (event.tag === 'expense-sync') {
    event.waitUntil(
      // Implement sync logic for offline expense submissions
      syncOfflineExpenses()
    );
  }
});

// Push notifications (if you want to add this feature later)
self.addEventListener('push', (event) => {
  console.log('Service Worker: Push notification received');
  
  if (event.data) {
    const data = event.data.json();
    
    const options = {
      body: data.body,
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-72x72.png',
      vibrate: [100, 50, 100],
      data: {
        dateOfArrival: Date.now(),
        primaryKey: data.primaryKey || 1
      }
    };
    
    event.waitUntil(
      self.registration.showNotification(data.title, options)
    );
  }
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  console.log('Service Worker: Notification clicked');
  
  event.notification.close();
  
  event.waitUntil(
    clients.openWindow('/')
  );
});

// Helper function for syncing offline expenses
async function syncOfflineExpenses() {
  try {
    // Implementation would depend on your offline storage strategy
    // This is a placeholder for future offline functionality
    console.log('Service Worker: Syncing offline expenses...');
    
    // You could store offline actions in IndexedDB and sync them here
    
    return Promise.resolve();
  } catch (error) {
    console.error('Service Worker: Sync failed:', error);
    throw error;
  }
} 