import { Inter } from 'next/font/google'
import { Providers } from './providers'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import './globals.css'
import '@fontsource/roboto/300.css'
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/500.css'
import '@fontsource/roboto/700.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Feast Picker',
  description: 'The ultimate solution to your culinary conundrums!',
  openGraph: {
    images: '/public/logo.png',
    type: 'website',
    url: 'https://feast-picker.vercel.app/',
    title: 'Feast Picker',
    description: 'The ultimate solution to your culinary conundrums!',
  },
}

const classes = [
  'flex flex-col items-center',
  'min-h-[calc(100vh_-_48px)] sm:min-h-[calc(100vh_-_56px)] md:min-h-[calc(100vh_-_64px)]',
  'max-h-[calc(100vh_-_48px)] sm:max-h-[calc(100vh_-_56px)] md:max-h-[calc(100vh_-_64px)]',
  'mt-12 sm:mt-14 md:mt-16',
  'px-4 sm:px-8 md:px-24',
  'w-full max-w-screen',
  'overflow-y-auto',
  'bg-slate-900',
].join(' ')

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang='en'>
      <body className={inter.className}>
        <main className={classes}>
          <Providers>{children}</Providers>
        </main>
      </body>
    </html>
  )
}
