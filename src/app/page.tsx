'use client'

import clsx from 'clsx'
import { Check } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { signIn, useSession } from 'next-auth/react'
import Loading from './loading'
import { GoogleIcon } from '@/components/common/icons/google-logo'
import { UpcomingMeals } from '@/components/meal-plan/upcoming-meals'

// Signed in, home is the meal plan; signed out, it says what Feast Planner is
export default function Home() {
  const { status } = useSession()

  if (status === 'loading') return <Loading />
  return status === 'authenticated' ? <UpcomingMeals /> : <Welcome />
}

// White, with Google's own logo colors, as Google asks of its button
function SignInButton() {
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

const MOCKUP =
  'flex min-w-0 flex-[1_1_22rem] flex-col rounded-3xl border border-border-light bg-card'

// What saving finds on a recipe page
function SaveMockup() {
  const facts = [
    ['Prep', '15 min'],
    ['Cook', '75 min'],
    ['Servings', '4'],
    ['Calories', '480'],
  ]

  return (
    <div aria-hidden className={`${MOCKUP} gap-3.5 p-6`}>
      <p className='font-bold'>Review recipe</p>
      <div className='rounded-xl border border-border-dark px-3.5 py-3 font-display text-xl'>
        Lemon Herb Roast Chicken
      </div>
      <div className='grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-2'>
        {facts.map(([label, value]) => (
          <div key={label} className='rounded-xl bg-tertiary px-3 py-2'>
            <span className='block text-sm text-text-secondary'>{label}</span>
            <span className='font-semibold'>{value}</span>
          </div>
        ))}
      </div>
      <p className='text-text-secondary'>8 ingredients and 5 steps found</p>
    </div>
  )
}

// The planner picking from tagged recipes
function PlanMockup() {
  const tags = [
    ['dinner', true],
    ['chicken', false],
    ['soup', true],
    ['sunday', false],
  ] as const
  const picks = [
    ['Creamy Tomato Soup', 'Wed dinner'],
    ['Homemade Pizza', 'Thu dinner'],
  ]

  return (
    <div aria-hidden className={`${MOCKUP} gap-4 p-6`}>
      <div className='flex items-center justify-between gap-3'>
        <span className='font-semibold'>How many meals?</span>
        <span className='flex items-center gap-1 rounded-xl border border-border-dark p-1'>
          <span className='grid size-8 place-items-center text-text-secondary'>
            –
          </span>
          <span className='w-7 text-center font-bold'>5</span>
          <span className='grid size-8 place-items-center text-text-secondary'>
            +
          </span>
        </span>
      </div>
      <div className='flex flex-col gap-2'>
        <span className='font-semibold'>Only recipes tagged</span>
        <span className='flex flex-wrap gap-1.5'>
          {tags.map(([tag, chosen]) => (
            <span
              key={tag}
              className={
                chosen
                  ? 'rounded-full bg-primary px-3 py-1 text-sm font-bold text-on-primary'
                  : 'rounded-full border border-border-dark px-3 py-1 text-sm'
              }
            >
              {tag}
            </span>
          ))}
        </span>
      </div>
      <div className='flex flex-col gap-1.5 border-t border-border-light pt-3'>
        {picks.map(([dish, when]) => (
          <span key={dish} className='flex justify-between gap-3'>
            <span className='font-display text-lg'>{dish}</span>
            <span className='text-text-secondary'>{when}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

// A few things on the shopping list, one checked off
function ShopMockup() {
  const items = [
    ['Butter', '5 tbsp', false],
    ['Lemon', '2', true],
    ['Salmon fillets', '4', false],
    ['Greek yogurt', '1/2 cup', false],
  ] as const

  return (
    <div
      aria-hidden
      className={`${MOCKUP} divide-y divide-border-light px-5 py-2`}
    >
      {items.map(([name, amount, checked]) => (
        <span key={name} className='flex min-h-13 items-center gap-3'>
          {checked ? (
            <span className='grid size-5 place-items-center rounded-md bg-primary text-on-primary'>
              <Check className='size-3.5' strokeWidth={3} />
            </span>
          ) : (
            <span className='size-5 rounded-md border-2 border-border-dark' />
          )}
          {checked ? (
            <span className='text-text-tertiary line-through'>{`${name}, ${amount}`}</span>
          ) : (
            <span>
              <span className='font-semibold'>{name}</span>
              <span className='text-text-secondary'>{`, ${amount}`}</span>
            </span>
          )}
        </span>
      ))}
    </div>
  )
}

const STEPS = [
  {
    title: 'Save any recipe in one click',
    text: 'On a recipe site, click the Feast Planner button. It reads the recipe for you, so there’s nothing to copy out by hand. Check what it found, fix anything that’s off, and save.',
    more: 'Works with the Chrome extension, a bookmark in any other browser, or a link you paste in, Pinterest pins included.',
    mockup: <SaveMockup />,
  },
  {
    title: 'Plan the week from your recipes',
    text: 'Say how many meals you want and which tags to draw from, like soup or chicken, or which to skip. Feast Planner picks them for you. Swap any you don’t fancy and choose which day each one goes on.',
    more: 'Your next meal is always first on the page. Mark it cooked when you’re done.',
    mockup: <PlanMockup />,
  },
  {
    title: 'Shop from one list',
    text: 'Your shopping list adds up what every meal needs. Group it by item, meal or dish, check things off as you shop, or copy it into your notes.',
    mockup: <ShopMockup />,
  },
]

function Welcome() {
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

      <section
        aria-labelledby='how-it-works'
        className='flex flex-col gap-14 border-t border-border-light py-14 sm:py-20'
      >
        <h2 id='how-it-works' className='font-display text-4xl'>
          How it works
        </h2>
        <ol className='flex flex-col gap-18'>
          {STEPS.map((step, index) => (
            // The picture swaps sides each step on wider screens; on phones,
            // the words always come first
            <li
              key={step.title}
              className={clsx(
                'flex items-center gap-x-16 gap-y-8',
                index % 2 === 1 ? 'flex-wrap-reverse' : 'flex-wrap',
              )}
            >
              <div
                className={clsx(
                  'flex min-w-0 flex-[1_1_22rem] gap-6',
                  index % 2 === 1 && 'order-last',
                )}
              >
                <span
                  aria-hidden
                  className='font-display text-6xl leading-[0.9] text-primary'
                >
                  {index + 1}
                </span>
                <div className='flex flex-col gap-3'>
                  <h3 className='font-display text-3xl leading-tight'>
                    {step.title}
                  </h3>
                  <p className='max-w-[36em] text-lg text-text-primary/90'>
                    {step.text}
                  </p>
                  {step.more && (
                    <p className='max-w-[36em] text-text-secondary'>
                      {step.more}
                    </p>
                  )}
                </div>
              </div>
              {step.mockup}
            </li>
          ))}
        </ol>
      </section>

      <section className='flex flex-wrap items-center justify-between gap-x-12 gap-y-6 rounded-3xl border border-border-light bg-card px-6 py-10 sm:px-10 sm:py-14'>
        <div className='flex items-center gap-5'>
          <Image src='/logo.png' alt='' width={88} height={88} />
          <h2 className='font-display text-4xl'>Let’s feast.</h2>
        </div>
        <SignInButton />
      </section>

      <footer className='mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border-light pt-6 text-text-secondary'>
        <p>{`Copyright © Feast Planner ${new Date().getFullYear()}.`}</p>
        <nav aria-label='Footer' className='-mx-2 flex gap-2'>
          <Link
            href='/about'
            className='inline-flex min-h-11 items-center rounded-lg px-2 hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
          >
            About
          </Link>
          <Link
            href='/privacy'
            className='inline-flex min-h-11 items-center rounded-lg px-2 hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
          >
            Privacy policy
          </Link>
        </nav>
      </footer>
    </div>
  )
}
