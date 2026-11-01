'use client'

import { signIn } from 'next-auth/react'
import { GoogleIcon } from '@/components/common/icons/google-logo'

// White, with Google's own logo colors, as Google asks of its button
export function SignInButton() {
  return (
    <button
      type='button'
      onClick={() => signIn('google', { callbackUrl: '/' })}
      className='inline-flex h-14 items-center justify-center gap-3 rounded-xl bg-white px-7 text-lg font-medium text-black shadow-card transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-sm:w-full'
    >
      <GoogleIcon />
      Sign in with Google
    </button>
  )
}
