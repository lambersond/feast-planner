'use client'

import Image from 'next/image'
import Link from 'next/link'
import { signIn, useSession } from 'next-auth/react'
import Loading from './loading'
import { GoogleIcon } from '@/components/common/icons/google-logo'
import { UpcomingMeals } from '@/components/meal-plan/upcoming-meals'

// Signed in, home is the meal plan; signed out, it says what Feast Picker is
export default function Home() {
  const { status } = useSession()

  if (status === 'loading') return <Loading />
  return status === 'authenticated' ? <UpcomingMeals /> : <PageContent />
}

function PageContent() {
  return (
    <div className='flex w-full max-w-3xl flex-col gap-5 pt-12 text-lg text-text-primary/80 sm:pt-16'>
      <div className='flex items-center gap-12'>
        <Image
          src='/logo.png'
          alt='logo'
          width={128}
          height={128}
          className='hidden md:block'
        />
        <h1 className='font-display text-4xl text-text-primary'>
          Welcome to Feast Picker!
        </h1>
      </div>
      <p>
        Ever found yourself scrolling endlessly through lists of recipes, unable
        to decide what to cook? Say goodbye to indecision with Feast Picker, the
        ultimate solution to your culinary conundrums!
      </p>
      <p>
        Feast Picker simplifies mealtime choices by turning your food
        preferences into a fun, easy, and exciting selection process.
        Here&apos;s how it works:
      </p>
      <p>
        <b className='text-text-primary'>Input with Ease:</b> Start by entering
        your food entries - be it ingredients you have at home, dishes
        you&apos;re craving, or restaurants you&apos;re considering. Our
        platform is designed to accept a wide range of culinary inputs, making
        sure your options are as broad or as specific as you like.
      </p>
      <p>
        <b className='text-text-primary'>Embrace the Surprise:</b> With the
        press of a button, Feast Picker selects a random number of entries from
        your list. Our algorithm ensures a balanced variety, turning the mundane
        task of deciding what to eat into an exciting reveal.
      </p>
      <p>Don&apos;t let mealtime decisions be a chore. Let&apos;s Feast!</p>
      {/* White, with Google's own logo colors, as Google asks of its button */}
      <button
        type='button'
        onClick={() => signIn('google', { callbackUrl: '/' })}
        className='mt-2 inline-flex h-12 w-full items-center justify-center gap-3 rounded-lg bg-white px-6 text-base font-medium text-black shadow-card transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
      >
        <GoogleIcon />
        Sign in with Google
      </button>
      <p className='text-center text-sm text-text-secondary'>
        See what Feast Picker keeps about you in its{' '}
        <Link
          href='/privacy'
          className='text-primary underline-offset-2 hover:underline'
        >
          privacy policy
        </Link>
        .
      </p>
    </div>
  )
}
