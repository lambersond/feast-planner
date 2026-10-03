'use client'

import Button from '@mui/material/Button'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { signIn, useSession } from 'next-auth/react'
import Loading from './loading'
import { GoogleIcon } from '@/components/common/icons/google-logo'

export default function Home() {
  const { status } = useSession()

  if (status === 'authenticated') redirect('/my-recipes')

  return status === 'loading' ? <Loading /> : <PageContent />
}

function PageContent() {
  return (
    <div className='flex flex-col max-w-(--breakpoint-md) mt-16 mb-4'>
      <div className='flex items-center gap-12'>
        <Image
          src='/logo.png'
          alt='logo'
          width={128}
          height={128}
          className='hidden md:block'
        />
        <h1 className='text-4xl font-bold'>Welcome to Feast Picker!</h1>
      </div>
      <p className='text-lg mb-0'>
        Ever found yourself scrolling endlessly through lists of recipes, unable
        to decide what to cook? Say goodbye to indecision with Feast Picker, the
        ultimate solution to your culinary conundrums!
      </p>
      <p className='text-lg mb-0'>
        Feast Picker simplifies mealtime choices by turning your food
        preferences into a fun, easy, and exciting selection process.
        Here&apos;s how it works:
      </p>
      <p className='text-lg mb-0'>
        <b>Input with Ease:</b> Start by entering your food entries - be it
        ingredients you have at home, dishes you&apos;re craving, or restaurants
        you&apos;re considering. Our platform is designed to accept a wide range
        of culinary inputs, making sure your options are as broad or as specific
        as you like.
      </p>
      <p className='text-lg mb-0'>
        <b>Embrace the Surprise:</b> With the press of a button, Feast Picker
        selects a random number of entries from your list. Our algorithm ensures
        a balanced variety, turning the mundane task of deciding what to eat
        into an exciting reveal.
      </p>
      <p className='text-lg'>
        Don&apos;t let mealtime decisions be a chore. Let&apos;s Feast!
      </p>
      <Button
        onClick={() => signIn('google', { callbackUrl: '/my-recipes' })}
        fullWidth
        variant='contained'
        startIcon={<GoogleIcon />}
      >
        Sign in with Google
      </Button>
    </div>
  )
}
