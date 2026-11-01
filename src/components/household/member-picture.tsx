import { UserRound } from 'lucide-react'
import Image from 'next/image'
import type { HouseholdMember } from '@/schemas/types'

/** A member's picture, or their initial for someone without one. */
export function MemberPicture({
  member,
}: Readonly<{ member: HouseholdMember }>) {
  if (member.image) {
    return (
      <Image
        src={member.image}
        alt=''
        width={40}
        height={40}
        className='size-10 shrink-0 rounded-full border border-border-light'
      />
    )
  }

  const initial = member.name.trim().charAt(0).toUpperCase()
  return (
    <span
      aria-hidden
      className='grid size-10 shrink-0 place-items-center rounded-full border border-border-light bg-tertiary font-semibold text-text-primary'
    >
      {initial || <UserRound className='size-5' />}
    </span>
  )
}
