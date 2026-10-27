'use client'

import { useEffect, useId, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Loading from '../loading'
import { CARD, HouseholdSection } from './household-section'
import { InstallAppSection } from './install-app-section'
import { BookmarkletSetup } from '@/components/recipe/bookmarklet'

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
  const saveHeadingId = useId()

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
      <h1 className='font-display text-3xl'>Your account</h1>
      <div className='flex flex-col items-center gap-6 rounded-2xl border border-border-light bg-card p-6 shadow-card md:flex-row'>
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
              <dt className='text-sm font-semibold text-text-secondary'>
                Recipes created
              </dt>
              <dd className='text-2xl font-bold'>{data?.createdRecipes}</dd>
            </div>
            <div>
              <dt className='text-sm font-semibold text-text-secondary'>
                Recipes saved
              </dt>
              <dd className='text-2xl font-bold'>{data?.savedRecipes}</dd>
            </div>
          </dl>
        </div>
      </div>
      <HouseholdSection />
      <InstallAppSection />
      <section aria-labelledby={saveHeadingId} className={CARD}>
        <h2 id={saveHeadingId} className='text-xl font-bold'>
          Save recipes from any site
        </h2>
        <BookmarkletSetup headingLevel={3} />
      </section>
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
  )
}
