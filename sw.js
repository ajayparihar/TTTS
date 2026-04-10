// Service Worker for TTTS Encryptor - Progressive Web App Support
//
// This service worker enables offline functionality by caching critical assets
// and providing network fallback for the TTTS Encryptor application.
//
// Features:
// - Caches essential app files for offline use
// - On-demand caching of audio assets
// - Network-first strategy for dynamic content
// - Automatic cache cleanup and updates

// Cache name for versioning - update to force cache refresh
const CACHE_NAME = 'ttts-cache-v1';

// Critical assets that are cached immediately on install
// These are required for basic app functionality offline
const CRITICAL_ASSETS = [
  '/',                          // Root HTML page
  '/index.html',               // Main HTML file
  '/styles.css',               // Application styles
  '/app.js',                   // Main application logic
  '/aud/audio-manifest.js',    // Audio file manifest
  '/favicon_io/favicon-16x16.png',    // Small favicon
  '/favicon_io/favicon-32x32.png',    // Medium favicon
  '/favicon_io/apple-touch-icon.png', // Apple touch icon
  '/favicon_io/android-chrome-192x192.png', // Android icon
  '/favicon_io/android-chrome-512x512.png', // Large Android icon
  '/favicon_io/favicon.ico',   // Traditional favicon
  '/site.webmanifest'          // PWA manifest
];

// Audio assets - cached on-demand to avoid bloating initial install
// Note: Audio files are large, so we cache them only when requested
const AUDIO_ASSETS = [
  // TUNG sounds (dots) - 43 variations for audio variety
  ...Array.from({length: 43}, (_, i) => `/aud/TUNG/t${String(i+1).padStart(2, '0')}.ogg`),
  // SAHUR sounds (dashes) - 41 variations
  '/aud/SAHUR/s01.ogg', '/aud/SAHUR/s02.ogg', '/aud/SAHUR/s03.ogg', '/aud/SAHUR/s04.ogg', 
  '/aud/SAHUR/s05.ogg', '/aud/SAHUR/s06.ogg', '/aud/SAHUR/s07.ogg', '/aud/SAHUR/s08.ogg', 
  '/aud/SAHUR/s09.ogg', '/aud/SAHUR/s010.ogg', '/aud/SAHUR/s011.ogg', '/aud/SAHUR/s12.ogg',
  '/aud/SAHUR/s13.ogg', '/aud/SAHUR/s14.ogg', '/aud/SAHUR/s15.ogg', '/aud/SAHUR/s16.ogg',
  '/aud/SAHUR/s17.ogg', '/aud/SAHUR/s18.ogg', '/aud/SAHUR/s19.ogg', '/aud/SAHUR/s20.ogg',
  '/aud/SAHUR/s21.ogg', '/aud/SAHUR/s22.ogg', '/aud/SAHUR/s23.ogg', '/aud/SAHUR/s24.ogg',
  '/aud/SAHUR/s25.ogg', '/aud/SAHUR/s26.ogg', '/aud/SAHUR/s27.ogg', '/aud/SAHUR/s28.ogg',
  '/aud/SAHUR/s29.ogg', '/aud/SAHUR/s30.ogg', '/aud/SAHUR/s31.ogg', '/aud/SAHUR/s32.ogg',
  '/aud/SAHUR/s33.ogg', '/aud/SAHUR/s34.ogg', '/aud/SAHUR/s35.ogg', '/aud/SAHUR/s36.ogg',
  '/aud/SAHUR/s37.ogg', '/aud/SAHUR/s38.ogg', '/aud/SAHUR/s39.ogg', '/aud/SAHUR/s40.ogg', 
  '/aud/SAHUR/s41.ogg'
];

// Combine critical and audio assets for caching
const ASSETS_TO_CACHE = CRITICAL_ASSETS;

// Install event - cache critical assets immediately
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS_TO_CACHE))
      .then(() => self.skipWaiting()) // Force activation of new service worker
  );
});

// Activate event - clean up old caches and claim clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => 
      Promise.all(
        keys.map((key) => { 
          if (key !== CACHE_NAME) return caches.delete(key); 
        })
      )
    ).then(() => self.clients.claim()) // Take control of all open clients
  );
});

// Fetch event - serve cached content or fetch from network
self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;
  
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        // Return cached version if available
        return cached;
      }
      // Fetch from network and cache the response
      return fetch(event.request).then((response) => {
        // Open cache and store successful responses
        return caches.open(CACHE_NAME).then((cache) => {
          try { 
            cache.put(event.request, response.clone()); 
          } catch (e) {
            // Ignore cache errors (e.g., for non-cacheable responses)
          }
          return response;
        });
      }).catch(() => {
        // Network failed - fallback to cached index for navigation requests
        return caches.match('/index.html');
      });
    })
  );
});

// Message event - handle service worker updates
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting(); // Allow immediate service worker activation
  }
});
