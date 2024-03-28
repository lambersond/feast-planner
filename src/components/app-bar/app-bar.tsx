'use client'

import { ChangeEvent, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSession, signIn, signOut } from 'next-auth/react'
import { useSetFoodItems } from '@/hooks/use-food-items'
import { Button } from '../common/buttons/button'
import { IconButton } from '../common/buttons/icon-button'
import { AccountIcon } from '../common/icons/account'
import { LoginIcon } from '../common/icons/login'
import { SearchInput } from '../common/inputs/search'
import { FoodItemModal } from '../modals/food-item-modal'
import { GenerateMealsModal } from '../modals/generate-meals-modal'
import { LoginProps, SearchProps } from './types'

export function AppBar() {
  const session = useSession()
  const hasAuth = session.status === 'authenticated'

  return (
    <div className='fixed top-0 left-0 w-full h-16 shadow-nav bg-zinc-900 z-[1000] shadow-md'>
      <div className='flex items-center h-full max-w-screen-xl mx-auto px-4 justify-between'>
        <Link href='/' className='flex gap-4 items-center'>
          <Image src='/logo.png' alt='logo' width={48} height={48} className='mt-[-6px]' />
          <p className='text-bold text-2xl'>Feast Picker</p>
        </Link>
        <Actions hasAuth={hasAuth} />
        <Search hasAuth={hasAuth} />
        <Login
          hasAuth={hasAuth}
          image={session.data?.user?.image}
          name={session.data?.user?.name}
        />
      </div>
    </div>
  )
}

const Actions = ({ hasAuth }: { hasAuth: boolean }) => {
  const [popups, setPopups] = useState({ create: false, generate: false })

  const handleState =
    (popup: keyof typeof popups, state = false) =>
    () => {
      setPopups(prev => ({ ...prev, [popup]: state }))
    }
  return hasAuth ? (
    <div className='flex gap-1 ml-4 pr-2 mr-auto'>
      <Button variant='text' onClick={handleState('create', true)}>
        add entry
      </Button>
      <Button variant='text' onClick={handleState('generate', true)}>
        generate list
      </Button>
      <FoodItemModal open={popups.create} onClose={handleState('create')} />
      <GenerateMealsModal open={popups.generate} onClose={handleState('generate')} />
    </div>
  ) : null
}

const Search = ({ hasAuth }: SearchProps) => {
  const { setFilter } = useSetFoodItems()

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFilter(e.target.value)
  }

  return hasAuth ? (
    <SearchInput onChange={handleChange} className='grow px-2 max-w-96 min-w-48 mr-8' />
  ) : null
}

const Login = ({ hasAuth, image, name }: LoginProps) => {
  const handleSignIn = () => {
    signIn('google')
  }

  const handleSignOff = () => {
    signOut()
  }

  if (hasAuth) {
    return (
      <div className='flex gap-2 align-center'>
        {image ? (
          <Image
            src={image}
            alt='user profile'
            className='w-10 h-10 rounded-full cursor-pointer'
            onClick={handleSignOff}
            width={32}
            height={32}
          />
        ) : (
          <div className='flex gap-1' onClick={handleSignOff}>
            <p>{name}</p>
            <AccountIcon color='white' />
          </div>
        )}
      </div>
    )
  }

  return (
    <IconButton onClick={handleSignIn}>
      <LoginIcon color='white' />
    </IconButton>
  )
}
