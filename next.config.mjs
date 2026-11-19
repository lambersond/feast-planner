/** @type {import('next').NextConfig} */
const nextConfig = {
  compiler: {
    // Builds the service worker into public/sw.js, with the code just
    // compiled for it to keep. It's built here, inside `next build`, rather
    // than after it, as what's in public/ is collected for deploying by the
    // end of `next build`, as Vercel's adapter does.
    async runAfterProductionCompile() {
      const [{ runBuildCommand }, { default: config }] = await Promise.all([
        import('@serwist/cli'),
        import('./serwist.config.mjs'),
      ])
      await runBuildCommand({ config: await config, watch: false })
    },
  },
  // Only the service worker uses Serwist, which ships as ES modules; listed
  // so its tests, which next/jest sets up from this, can run it
  transpilePackages: ['serwist', '@serwist/utils'],
  images: {
    qualities: [75, 100],
    remotePatterns: [
      // Photos people add to recipes, kept in Vercel Blob
      {
        protocol: 'https',
        hostname: '**.public.blob.vercel-storage.com',
        pathname: '/recipe-photos/**',
        search: '',
      },
      // Recipe sites' own photos, which imported recipes link to
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  headers: () => [
    // The service worker, which shows notifications: fetched fresh each
    // time, so a change reaches every browser, and allowed only this site
    {
      source: '/sw.js',
      headers: [
        {
          key: 'Content-Type',
          value: 'application/javascript; charset=utf-8',
        },
        {
          key: 'Cache-Control',
          value: 'no-cache, no-store, must-revalidate',
        },
        {
          key: 'Content-Security-Policy',
          value: "default-src 'self'; script-src 'self'",
        },
      ],
    },
  ],
}

export default nextConfig
