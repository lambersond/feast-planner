'use client'

import Image from 'next/image'
import Link from 'next/link'
import { signIn, useSession } from 'next-auth/react'
import Actions from './sections/actions'
import Navigation from './sections/navigation'
import Notifications from './sections/notifications'
import UserSettings from './sections/user-settings'
import { Button } from '@/components/common/button'
import { OFFLINE_MESSAGE } from '@/constants/offline'
import { useOffline } from '@/hooks/use-connectivity'

export function ResponsiveAppBar() {
  const { data, status } = useSession()
  const isAuthenticated = status === 'authenticated'
  // Signing in needs the internet, so offline it says so
  const offline = useOffline()

  return (
    // Nothing to press on paper
    <header className='sticky top-0 z-40 border-b border-border-light bg-appbar/95 backdrop-blur print:hidden'>
      <div className='mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-4 sm:h-16 sm:gap-4 sm:px-6 lg:px-8'>
        <Link
          href='/'
          className='flex shrink-0 items-center gap-2 rounded-lg text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
        >
          <Image src='/logo.png' alt='' width={40} height={40} />
          {/* Phones and tablets need the room for the menu and navigation */}
          <span className='text-xl font-extrabold tracking-tight max-sm:sr-only md:max-lg:sr-only'>
            Feast Planner
          </span>
        </Link>
        {isAuthenticated && <Navigation />}
        <div className='ml-auto flex items-center gap-2'>
          {isAuthenticated && (
            <>
              <Actions />
              <Notifications />
              <UserSettings user={data?.user} />
            </>
          )}
          {status === 'unauthenticated' && (
            <Button
              variant='secondary'
              size='sm'
              disabled={offline}
              title={offline ? OFFLINE_MESSAGE : undefined}
              onClick={() => signIn('google', { callbackUrl: '/' })}
            >
              Sign in
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
