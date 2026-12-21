'use client'

import { usePathname } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { Button, GoogleIcon } from '@/components/common'
import { OFFLINE_MESSAGE } from '@/constants/offline'
import { useOffline } from '@/hooks/use-connectivity'

/**
 * For someone signed out: sign in with Google, coming back to the link.
 * Signing in needs the internet, so offline it says so.
 */
export function SignInToAdd() {
  const pathname = usePathname()
  const offline = useOffline()

  return (
    <div className='flex flex-col gap-3'>
      <p className='text-text-secondary'>Sign in to add it to your recipes.</p>
      <div>
        <Button
          variant='secondary'
          size='lg'
          icon={GoogleIcon}
          disabled={offline}
          title={offline ? OFFLINE_MESSAGE : undefined}
          onClick={() => signIn('google', { callbackUrl: pathname })}
        >
          Sign in with Google
        </Button>
      </div>
    </div>
  )
}
