import { Inter } from 'next/font/google'
import { PageContainer } from '@/components/page-container'
import type { Metadata } from 'next'

import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Feast Picker',
  description: 'Feast Picker - The ultimate solution to your culinary conundrums!',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang='en'>
      <body className={inter.className}>
        <PageContainer>{children}</PageContainer>
      </body>
    </html>
  )
}
