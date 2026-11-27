import type { ManifestOptions, VitePWAOptions } from 'vite-plugin-pwa';

// Shared PWA configuration. Keeping the manifest and Workbox policy in a
// separate module lets the build and the PWA regression tests inspect the same
// values instead of duplicating them.
//
// Caching policy:
// - Precache only the app shell, hashed build assets, icons and small static
//   files produced by the Vite build.
// - Runtime-cache public fonts and public images with bounded expiration.
// - Never cache Firebase Auth, Firestore, Realtime Database, Firebase Storage
//   or Firebase Auth iframe traffic. Those requests are explicitly NetworkOnly.
// - The navigation fallback is limited to the public app shell; protected
//   path navigations are excluded and admin data is never cached.

export const APP_NAME = 'Sledge Classroom';
export const APP_SHORT_NAME = 'Sledge';
export const APP_THEME_COLOR = '#6366f1';
export const APP_BACKGROUND_COLOR = '#ffffff';

export const pwaManifest: Partial<ManifestOptions> = {
  id: '/',
  name: APP_NAME,
  short_name: APP_SHORT_NAME,
  description:
    'Free NUML BSCS study platform. Download curated lecture notes, past papers, and programming lab materials on Sledge Classroom. 100% free with zero login.',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  // Orientation intentionally unset; browser/device chooses it.
  background_color: APP_BACKGROUND_COLOR,
  theme_color: APP_THEME_COLOR,
  lang: 'en',
  dir: 'ltr',
  categories: ['education'],
  icons: [
    {
      src: '/pwa-192x192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-maskable-192x192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'maskable',
    },
    {
      src: '/pwa-maskable-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
};

export const pwaOptions: Partial<VitePWAOptions> = {
  // Prompt before activating a waiting service worker. The app shows a
  // dismissible update notice and only reloads after an explicit click.
  registerType: 'prompt',
  // Registration is handled by useRegisterSW in src/pwa/PwaUpdatePrompt.tsx.
  injectRegister: false,
  manifest: pwaManifest,
  workbox: {
    // App shell and content-hashed build output. Large decorative GIF/WebP
    // companions are deliberately excluded from precache and cached at runtime
    // only when actually used.
    globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
    globIgnores: [
      // Large decorative companions are runtime-cached only when used.
      '**/ichigo.gif',
      '**/miku.gif',
      '**/orihime.gif',
      '**/orihime.webp',
      // Unused legacy/Vite branding files stay in the deploy but are not
      // downloaded during service-worker installation.
      '**/favicon.png',
      '**/favicon.svg',
      '**/icons.svg',
      // Manifest icons are added automatically by vite-plugin-pwa; excluding
      // them from the glob scan avoids duplicate precache entries.
      '**/pwa-192x192.png',
      '**/pwa-512x512.png',
      '**/pwa-maskable-192x192.png',
      '**/pwa-maskable-512x512.png',
    ],
    cleanupOutdatedCaches: true,
    // A waiting worker must not take over an active session on its own.
    clientsClaim: false,
    skipWaiting: false,
    // Serve the public SPA shell for offline navigations. Protected path
    // navigations are excluded; hash routes are guarded at runtime by
    // ProtectedRoute and, authoritatively, by Firebase Security Rules.
    navigateFallback: 'index.html',
    navigateFallbackDenylist: [
      /^\/admin(?:[/?#]|$)/,
      /^\/login(?:[/?#]|$)/,
      /^\/api\//,
      /^\/__\//,
    ],
    runtimeCaching: [
      // Security exclusions: authentication and data services always go to
      // the network. Workbox has no catch-all cache rule, so these rules are
      // explicit documentation as well as a guard against future edits.
      {
        urlPattern: /^https:\/\/identitytoolkit\.googleapis\.com\/.*/i,
        handler: 'NetworkOnly',
      },
      {
        urlPattern: /^https:\/\/securetoken\.googleapis\.com\/.*/i,
        handler: 'NetworkOnly',
      },
      {
        urlPattern: /^https:\/\/firestore\.googleapis\.com\/.*/i,
        handler: 'NetworkOnly',
      },
      {
        urlPattern: /^https:\/\/[^/]*firebaseio\.com\/.*/i,
        handler: 'NetworkOnly',
      },
      {
        urlPattern: /^https:\/\/[^/]*firebasedatabase\.app\/.*/i,
        handler: 'NetworkOnly',
      },
      {
        urlPattern: /^https:\/\/firebasestorage\.googleapis\.com\/.*/i,
        handler: 'NetworkOnly',
      },
      {
        urlPattern: /\/__\/auth\//i,
        handler: 'NetworkOnly',
      },
      // Public fonts used by the existing design.
      {
        urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
        handler: 'StaleWhileRevalidate',
        options: {
          cacheName: 'sledge-google-fonts-stylesheets',
          expiration: {
            maxEntries: 10,
            maxAgeSeconds: 60 * 60 * 24 * 365,
          },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
      {
        urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
        handler: 'CacheFirst',
        options: {
          cacheName: 'sledge-google-fonts-webfonts',
          expiration: {
            maxEntries: 20,
            maxAgeSeconds: 60 * 60 * 24 * 365,
          },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
      {
        urlPattern: /^https:\/\/cdnjs\.cloudflare\.com\/.*/i,
        handler: 'StaleWhileRevalidate',
        options: {
          cacheName: 'sledge-font-awesome',
          expiration: {
            maxEntries: 10,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
      // Public, same-origin decorative/static images. Firebase Storage is a
      // different origin and is covered by the NetworkOnly rule above.
      {
        urlPattern: /\.(?:png|jpg|jpeg|gif|webp|svg)$/i,
        handler: 'CacheFirst',
        options: {
          cacheName: 'sledge-public-images',
          expiration: {
            maxEntries: 24,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
    ],
  },
  devOptions: {
    // Production and `vite preview` are the supported PWA test surfaces.
    // Keeping the dev SW disabled avoids stale caches during local editing.
    enabled: false,
  },
};
