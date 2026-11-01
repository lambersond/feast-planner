import Image from 'next/image'
import Link from 'next/link'
import { HowItWorks } from './how-it-works'
import { SignInButton } from './sign-in-button'
import { WelcomeFooter } from './welcome-footer'

// What Feast Planner is, for someone who isn't signed in
export function Welcome() {
  return (
    <div className='flex w-full flex-col'>
      <section className='flex flex-wrap items-center gap-x-16 gap-y-12 py-12 sm:py-20'>
        <div className='flex min-w-0 flex-[999_1_32rem] flex-col gap-6'>
          <h1 className='font-display text-5xl leading-[1.02] tracking-tight text-balance sm:text-6xl lg:text-7xl'>
            Know what you’re cooking all week.
          </h1>
          <p className='max-w-[34em] text-xl leading-relaxed text-text-primary/90'>
            Save recipes from any site in one click, plan your week from them,
            and shop from one list that adds it all up.
          </p>
          <div className='flex flex-col items-start gap-3 pt-2'>
            <SignInButton />
            <p className='text-text-secondary'>
              See what Feast Planner keeps about you in its{' '}
              <Link
                href='/privacy'
                className='text-primary underline-offset-2 hover:underline'
              >
                privacy policy
              </Link>
              .
            </p>
          </div>
        </div>
        <div className='flex flex-[1_1_16rem] justify-center'>
          <div className='grid size-64 place-items-center rounded-full border border-border-light bg-card sm:size-75'>
            <Image
              src='/logo.png'
              alt='The Feast Planner chef, a wooden spoon in a chef’s hat holding a fork and spatula'
              width={236}
              height={236}
              preload
              className='size-50 sm:size-59'
            />
          </div>
        </div>
      </section>

      <HowItWorks />

      <section className='flex flex-wrap items-center justify-between gap-x-12 gap-y-6 rounded-3xl border border-border-light bg-card px-6 py-10 sm:px-10 sm:py-14'>
        <div className='flex items-center gap-5'>
          <Image src='/logo.png' alt='' width={88} height={88} />
          <h2 className='font-display text-4xl'>Let’s feast.</h2>
        </div>
        <SignInButton />
      </section>

      <WelcomeFooter />
    </div>
  )
}
