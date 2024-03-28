import { Inter } from 'next/font/google'
import { PageContainer } from '@/components/page-container'
import { Providers } from './providers'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Feast Picker',
  description: 'The ultimate solution to your culinary conundrums!',
  openGraph: {
    images: '/public/logo.png',
  },
}

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang='en'>
      <body className={inter.className}>
        <main className='flex min-h-screen max-h-screen min-w-screen flex-col items-center gap-8 overflow-hidden bg-[#1c1f29]'>
          <Providers>
            <PageContainer>{children}</PageContainer>
          </Providers>
        </main>
      </body>
    </html>
  )
}
