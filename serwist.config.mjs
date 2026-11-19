// How Serwist builds the service worker, src/service-worker/sw.ts, into
// public/sw.js, with the app's code and files for it to keep. `next build`
// runs it once the app's code is compiled (see next.config.mjs); by itself,
// after a build: npx serwist build serwist.config.mjs
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { serwist } from '@serwist/next/config'

// A file's revision, so browsers fetch what's made from it again only once
// it changes
const revisionOf = file =>
  createHash('sha256').update(readFileSync(file)).digest('hex')

export default serwist({
  swSrc: 'src/service-worker/sw.ts',
  swDest: 'public/sw.js',
  globPatterns: [
    // The app's code, styles and fonts, without source maps
    '.next/static/**/*.{js,css,woff2}',
    // The icons notifications and the installed app use
    'public/icons/*.png',
  ],
  // Pages are saved as they're seen, as they're the person's: none is kept
  // as built
  precachePrerendered: false,
  additionalPrecacheEntries: [
    // The page shown offline, listed rather than found, as Serwist takes an
    // HTML file it finds for a page and drops its .html
    { url: '/offline.html', revision: revisionOf('public/offline.html') },
    // The manifest an installed app opens with, which app/manifest.ts makes
    {
      url: '/manifest.webmanifest',
      revision: revisionOf('src/app/manifest.ts'),
    },
  ],
})
