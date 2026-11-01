'use client'

import Image from 'next/image'
import { useAccountProfile } from './use-account-profile'

/** The person's picture and name, and how many recipes they've made and saved. */
export function AccountProfile() {
  const data = useAccountProfile()

  return (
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
  )
}
