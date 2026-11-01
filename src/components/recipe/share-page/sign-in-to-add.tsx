'use client'

import { usePathname } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { Button, GoogleIcon } from '@/components/common'

/** For someone signed out: sign in with Google, coming back to the link. */
export function SignInToAdd() {
  const pathname = usePathname()

  return (
    <div className='flex flex-col gap-3'>
      <p className='text-text-secondary'>Sign in to add it to your recipes.</p>
      <div>
        <Button
          variant='secondary'
          size='lg'
          icon={GoogleIcon}
          onClick={() => signIn('google', { callbackUrl: pathname })}
        >
          Sign in with Google
        </Button>
      </div>
    </div>
  )
}
