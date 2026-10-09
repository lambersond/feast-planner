'use client'

import { useEffect, useState } from 'react'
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
    <div className='flex w-full max-w-4xl flex-col gap-8 pt-8'>
      <h1 className='text-3xl font-bold tracking-tight'>Your account</h1>
      <div className='flex flex-col items-center gap-6 rounded-2xl border border-slate-800 bg-slate-800/50 p-6 md:flex-row'>
        {!!data?.image && (
          <Image
            src={data?.image}
            alt='Profile Picture'
            width={120}
            height={120}
            className='rounded-full'
            quality={100}
            preload
          />
        )}
        <div className='flex flex-col gap-3 text-center md:text-left'>
          <p className='text-2xl font-semibold'>{data?.name}</p>
          <dl className='flex gap-8'>
            <div>
              <dt className='text-xs font-semibold tracking-wide text-slate-400 uppercase'>
                Recipes created
              </dt>
              <dd className='text-2xl font-bold'>{data?.createdRecipes}</dd>
            </div>
            <div>
              <dt className='text-xs font-semibold tracking-wide text-slate-400 uppercase'>
                Recipes saved
              </dt>
              <dd className='text-2xl font-bold'>{data?.savedRecipes}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  )
}
