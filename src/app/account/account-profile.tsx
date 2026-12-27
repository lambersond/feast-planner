import Image from 'next/image'
import { recipeCounts } from './utils'
import type { AccountProfileProps } from './types'

/** The person's picture and name, and how many recipes they've made and saved. */
export function AccountProfile({ profile }: Readonly<AccountProfileProps>) {
  return (
    <div className='flex items-center gap-3.5'>
      {/* Beside their name, so it says nothing more */}
      <span className='size-14 shrink-0 overflow-hidden rounded-full bg-tertiary'>
        {!!profile?.image && (
          <Image
            src={profile.image}
            alt=''
            width={56}
            height={56}
            className='size-14'
            quality={100}
            preload
          />
        )}
      </span>
      {profile && (
        <div className='min-w-0'>
          <p className='text-lg font-bold wrap-anywhere'>{profile.name}</p>
          <p className='text-sm text-text-secondary'>{recipeCounts(profile)}</p>
        </div>
      )}
    </div>
  )
}
