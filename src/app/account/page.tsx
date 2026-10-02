'use client'

import { useEffect, useState } from 'react'
import { Typography } from '@mui/material'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Loading from '../loading'

type MeResponse = {
  name: string
  image: string
  createdRecipes: number
  savedRecipes: number
}

export default function Account() {
  const session = useSession()

  if (session.status === 'loading') return <Loading />
  if (session.status === 'unauthenticated') redirect('/')

  return <PageContent />
}

const PageContent = () => {
  const [data, setData] = useState<MeResponse>()

  useEffect(() => {
    async function fetchData() {
      const response = await fetch('/api/user/me', {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      })
      const body = await response.json()

      setData(body)
    }
    fetchData()
  }, [])

  return (
    <div className='flex flex-col gap-8 mt-16 max-w-(--breakpoint-lg) w-full'>
      <Typography variant='h3' className='self-center md:self-start'>
        Your Account:
      </Typography>
      <div className='flex flex-wrap gap-6 items-center flex-col md:flex-row'>
        {!!data?.image && (
          <Image
            src={data?.image}
            alt='Profile Picture'
            width={150}
            height={150}
            className='rounded-full'
            quality={100}
            priority
          />
        )}
        <div className='flex flex-col gap-2'>
          <Typography variant='h4'>Name: {data?.name}</Typography>
          <Typography variant='h5'>
            Recipes Created: <b>{data?.createdRecipes}</b>
          </Typography>
          <Typography variant='h5'>
            Recipes Saved: <b>{data?.savedRecipes}</b>
          </Typography>
        </div>
      </div>
    </div>
  )
}
