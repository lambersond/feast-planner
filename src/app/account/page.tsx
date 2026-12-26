import Link from 'next/link'
import { AccountProfile } from './account-profile'
import { HouseholdSection } from './household-section'
import { InstallAppSection } from './install-app-section'
import { NotificationsSection } from './notifications-section'
import { SaveRecipesSection } from './save-recipes-section'
import { SignedIn } from './signed-in'
import { SupportSection } from './support-section'
import { supportConfigured } from '@/server/support'

export default function Account() {
  return (
    <SignedIn>
      <div className='flex w-full max-w-4xl flex-col gap-8 pt-8'>
        <h1 className='font-display text-3xl'>Your account</h1>
        <AccountProfile />
        <HouseholdSection />
        <InstallAppSection />
        <NotificationsSection />
        <SaveRecipesSection />
        {/* Only once Stripe's keys are set, read when the site is built */}
        {supportConfigured() && <SupportSection />}
        <p className='text-sm text-text-secondary'>
          To see what Feast Planner keeps about you, or to delete your account,
          see the{' '}
          <Link
            href='/privacy'
            className='text-primary underline-offset-2 hover:underline'
          >
            privacy policy
          </Link>
          .
        </p>
      </div>
    </SignedIn>
  )
}
