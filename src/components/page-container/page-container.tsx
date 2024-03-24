'use client'
import { AppBar } from '../app-bar'

export function PageContainer({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <>
      <AppBar />
      {children}
    </>
  )
}
