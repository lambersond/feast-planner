import { AccountSettings } from './account-settings'
import { SignedIn } from './signed-in'
import { supportConfigured } from '@/server/support'

export default function Account() {
  return (
    <SignedIn>
      {/* Support only once Stripe's keys are set, read when the site is built */}
      <AccountSettings support={supportConfigured()} />
    </SignedIn>
  )
}
