'use client'

import { signIn } from 'next-auth/react'
import { GoogleIcon } from '@/components/common/icons/google-logo'
import { OFFLINE_MESSAGE } from '@/constants/offline'
import { useOffline } from '@/hooks/use-connectivity'

// White, with Google's own logo colors, as Google asks of its button.
// Signing in needs the internet, so offline it says so.
export function SignInButton() {
  const offline = useOffline()

  return (
    <button
      type='button'
      disabled={offline}
      title={offline ? OFFLINE_MESSAGE : undefined}
      onClick={() => signIn('google', { callbackUrl: '/' })}
      className='inline-flex h-14 items-center justify-center gap-3 rounded-xl bg-white px-7 text-lg font-medium text-black shadow-card transition-colors hover:not-disabled:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 max-sm:w-full'
    >
      <GoogleIcon />
      Sign in with Google
    </button>
  )
}
