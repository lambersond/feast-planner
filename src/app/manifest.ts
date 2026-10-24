import type { MetadataRoute } from 'next'

// The page's colour in the dark theme, from --color-page and --color-appbar
// in globals.css, so the screen shown while it opens, and the phone's bar
// over it, match the app
const PAGE = '#0e2235'

/**
 * What a phone or computer needs to install Feast Planner as an app: its
 * name, icons and colours. Installed on an iPhone, it can notify.
 */
export default function manifest(): MetadataRoute.Manifest {
  // The manifest's own names are in snake case, which the code's camel case
  // rule allows only in brackets
  return {
    id: '/',
    name: 'Feast Planner',
    ['short_name']: 'Feast Planner',
    description:
      'Keeps your recipes, plans your meals and makes your shopping list.',
    ['start_url']: '/',
    scope: '/',
    display: 'standalone',
    ['background_color']: PAGE,
    ['theme_color']: PAGE,
    // Made from public/logo.png by scripts/make-app-icons.mjs
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
