'use client'

import { MouseEvent, useState } from 'react'
import Image from 'next/image'
import { signIn, useSession } from 'next-auth/react'
import { Button } from '@/components/common/buttons/button'
import { GoogleIcon } from '@/components/common/icons/google-logo'
import { FoodItemModal } from '@/components/modals/food-item-modal'
import { useFoodItems } from '@/hooks/use-food-items'
import { FoodItemCard } from '../components/food-item/food-item-card'
import type { FoodItem } from '@prisma/client'

export default function Home() {
  const data = useFoodItems()
  const session = useSession()

  const [foodItem, setFoodItem] = useState<FoodItem | undefined>()

  const onEdit = (item: FoodItem) => (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()

    setFoodItem(item)
  }
  const onClose = () => setFoodItem(undefined)

  return (
    <span className='flex flex-col items-center min-h-[calc(100vh_-_64px)] max-h-[calc(100vh_-_64px)] w-full max-w-screen overflow-y-auto mt-16 px-24'>
      {session.status === 'authenticated' ? (
        <div className='flex flex-wrap gap-2 mt-16 max-w-screen-lg'>
          {data.map(item => (
            <FoodItemCard key={item.id} foodItem={item} onEdit={onEdit(item)} />
          ))}
          <FoodItemModal open={!!foodItem} onClose={onClose} foodItem={foodItem} />
        </div>
      ) : (
        <div className='flex flex-col gap-4 max-w-screen-md mt-16'>
          <div className='flex items-center gap-12'>
            <Image src='/logo.png' alt='logo' width={128} height={128} />
            <h1 className='text-4xl font-bold'>Welcome to Feast Picker!</h1>
          </div>
          <p className='text-lg'>
            Ever found yourself scrolling endlessly through lists of recipes, unable to decide what
            to cook? Say goodbye to indecision with Feast Picker, the ultimate solution to your
            culinary conundrums!
          </p>
          <p className='text-lg'>
            Feast Picker simplifies mealtime choices by turning your food preferences into a fun,
            easy, and exciting selection process. Here&apos;s how it works:
          </p>
          <p className='text-lg'>
            <b>Input with Ease:</b> Start by entering your food entries - be it ingredients you have
            at home, dishes you&apos;re craving, or restaurants you&apos;re considering. Our
            platform is designed to accept a wide range of culinary inputs, making sure your options
            are as broad or as specific as you like.
          </p>
          <p className='text-lg'>
            <b>Embrace the Surprise:</b> With the press of a button, Feast Picker selects a random
            number of entries from your list. Our algorithm ensures a balanced variety, turning the
            mundane task of deciding what to eat into an exciting reveal.
          </p>
          <p className='text-lg'>Don&apos;t let mealtime decisions be a chore. Let&apos;s Feast!</p>
          <Button
            startIcon={<GoogleIcon />}
            onClick={() => signIn('google')}
            size='lg'
            variant='secondary'
          >
            Sign in with Google
          </Button>
        </div>
      )}
    </span>
  )
}
