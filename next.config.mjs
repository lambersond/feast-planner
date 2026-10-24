/** @type {import('next').NextConfig} */
const nextConfig = {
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
