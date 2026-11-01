import { UserRound } from 'lucide-react'
import Image from 'next/image'
import type { Session } from 'next-auth'

// The person's picture, or the first letter of their name without one
export function Avatar({ user }: Readonly<{ user: Session['user'] }>) {
  if (user?.image) {
    return (
      <Image
        src={user.image}
        alt=''
        width={36}
        height={36}
        className='size-9 rounded-full border border-border-light'
      />
    )
  }

  const initial = user?.name?.trim().charAt(0).toUpperCase()
  return (
    <span className='grid size-9 place-items-center rounded-full border border-border-light bg-card text-sm font-semibold text-text-primary'>
      {initial || <UserRound className='size-5' />}
    </span>
  )
}
