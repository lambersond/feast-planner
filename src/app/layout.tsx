// eslint-disable-next-line camelcase -- next/font's name for it
import { Figtree, Young_Serif } from 'next/font/google'
import { Providers } from './providers'
import { OfflineBanner } from '@/components/offline-banner'
import { ResponsiveAppBar, TabBar } from '@/components/responsive-app-bar'
import { SaveAnywhereFab } from '@/components/save-anywhere'
import { SiteFooter } from '@/components/site-footer'
import { SHARE_LOGO, SITE_URL } from '@/constants'
import { supportConfigured } from '@/server/support'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import './globals.css'

// Figtree for everything, and Young Serif for page titles and dish names
const figtree = Figtree({ subsets: ['latin'], variable: '--font-figtree' })
const youngSerif = Young_Serif({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-young-serif',
})

export const metadata: Metadata = {
  // Links shared from any page are made whole from this
  metadataBase: new URL(SITE_URL),
  title: 'Feast Planner',
  description: 'The ultimate solution to your culinary conundrums!',
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'Feast Planner',
    title: 'Feast Planner',
    description: 'The ultimate solution to your culinary conundrums!',
    images: [SHARE_LOGO],
  },
  // The logo is square, so it's shown beside the text rather than cropped
  twitter: { card: 'summary' },
  // Added to an iPhone's Home Screen, it opens as an app, where it can
  // notify, with this name and icon. Other phones read the manifest.
  appleWebApp: { capable: true, title: 'Feast Planner' },
  icons: {
    apple: {
      url: '/icons/apple-touch-icon.png',
      sizes: '180x180',
      type: 'image/png',
    },
  },
}

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    // Dark for now; a light theme only needs its own token values
    <html
      lang='en'
      className={`${figtree.variable} ${youngSerif.variable} dark`}
    >
      {/* A column at least as tall as the screen, whose main part grows to
          fill it, so a footer sits at the foot of the screen on a short page
          and after the content on a long one */}
      <body className='flex min-h-dvh flex-col'>
        <Providers>
          <ResponsiveAppBar />
          <OfflineBanner />
          {/* On paper, the paper's margins are the page's */}
          <main className='mx-auto flex w-full max-w-6xl grow flex-col items-center px-4 pb-16 sm:px-6 lg:px-8 print:p-0'>
            {children}
          </main>
          {/* Only on home and the account page. Support is linked once
              Stripe's keys are set, read when the site is built */}
          <SiteFooter supportLink={supportConfigured()} />
          <TabBar />
          <SaveAnywhereFab />
        </Providers>
      </body>
    </html>
  )
}
