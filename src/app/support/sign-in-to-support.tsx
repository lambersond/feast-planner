import { signIn } from 'next-auth/react'
import { Button } from '@/components/common'
import { OFFLINE_MESSAGE } from '@/constants/offline'
import { useOffline } from '@/hooks/use-connectivity'
import type { SignInToSupportProps } from './types'

// Back to this page once they're signed in
const signInHere = () => {
  void signIn('google', { callbackUrl: '/support' })
}

/**
 * A button to sign in first, as support is kept with the person's account.
 * Signing in needs the internet, so offline it says so.
 */
export function SignInToSupport({
  variant,
  size,
  className,
  children,
}: Readonly<SignInToSupportProps>) {
  const offline = useOffline()

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      disabled={offline}
      title={offline ? OFFLINE_MESSAGE : undefined}
      onClick={signInHere}
    >
      {children}
    </Button>
  )
}
