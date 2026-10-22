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
}

export default nextConfig
