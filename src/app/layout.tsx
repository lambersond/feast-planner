import { Inter } from 'next/font/google'
import { Providers } from './providers'
import { ResponsiveAppBar } from '@/components/responsive-app-bar'
import { SaveAnywhereFab } from '@/components/save-anywhere'
import { SHARE_LOGO, SITE_URL } from '@/constants'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  // Links shared from any page are made whole from this
  metadataBase: new URL(SITE_URL),
  title: 'Feast Picker',
  description: 'The ultimate solution to your culinary conundrums!',
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'Feast Picker',
    title: 'Feast Picker',
    description: 'The ultimate solution to your culinary conundrums!',
    images: [SHARE_LOGO],
  },
  // The logo is square, so it's shown beside the text rather than cropped
  twitter: { card: 'summary' },
}

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    // Dark for now; the gr8-retros tokens also define a light theme
    <html lang='en' className={`${inter.variable} dark`}>
      <body className='min-h-dvh'>
        <Providers>
          <ResponsiveAppBar />
          <main className='mx-auto flex w-full max-w-6xl flex-col items-center px-4 pb-16 sm:px-6 lg:px-8'>
            {children}
          </main>
          <SaveAnywhereFab />
        </Providers>
      </body>
    </html>
  )
}
