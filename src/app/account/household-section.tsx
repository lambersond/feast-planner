'use client'

import { useId } from 'react'
import { UserRound } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { Alert, buttonStyles, CircularLoader } from '@/components/common'
import { useHouseholdState } from '@/components/household/household-state'
import type {
  Household,
  HouseholdMember,
  Invitation,
} from '@/schemas/household-schema'

/** A section of the account page. */
export const CARD =
  'flex flex-col gap-4 rounded-2xl border border-border-light bg-card p-6 shadow-card'

/** The first word of a member's name, or "A member" when they have none. */
const firstName = (member: HouseholdMember) =>
  member.name.trim().split(/\s+/, 1)[0] || 'A member'

// Such as "You have 2 invitations"
const invitationsPhrase = (count: number) =>
  `You have ${count} ${count === 1 ? 'invitation' : 'invitations'}`

function MemberPicture({ member }: Readonly<{ member: HouseholdMember }>) {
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

function Tag({ children }: Readonly<{ children: string }>) {
  return (
    <span className='shrink-0 rounded-md bg-tertiary px-2 py-0.5 text-xs font-semibold text-text-secondary'>
      {children}
    </span>
  )
}

/** The household's name and who's in it, with the way to its page. */
function InHousehold({ household }: Readonly<{ household: Household }>) {
  return (
    <>
      <p className='font-display text-2xl wrap-anywhere'>
        {household.displayName}
      </p>
      <ul aria-label='Members' className='grid gap-3 sm:grid-cols-2'>
        {household.members.map(member => (
          <li key={member.userId} className='flex min-w-0 items-center gap-3'>
            <MemberPicture member={member} />
            <span className='truncate font-semibold'>{firstName(member)}</span>
            {member.owner && <Tag>Owner</Tag>}
            {member.you && <Tag>You</Tag>}
          </li>
        ))}
      </ul>
      <Link
        href='/household'
        className={buttonStyles({
          variant: 'secondary',
          className: 'self-start',
        })}
      >
        Manage household
      </Link>
    </>
  )
}

/** For someone in no household: how to get one, and invitations to them. */
function NoHousehold({ invitations }: Readonly<{ invitations: Invitation[] }>) {
  return (
    <>
      <p className='text-text-secondary'>You’re not in a household.</p>
      <div className='flex flex-wrap gap-2.5'>
        {invitations.length > 0 && (
          <Link href='/household' className={buttonStyles()}>
            {invitationsPhrase(invitations.length)}
          </Link>
        )}
        <Link
          href='/household'
          className={buttonStyles({ variant: 'secondary' })}
        >
          Make or join a household
        </Link>
      </div>
    </>
  )
}

/**
 * The household the person is in, from what the bell and the household page
 * share, or how to make or join one.
 */
export function HouseholdSection() {
  const headingId = useId()
  const loaded = useHouseholdState()

  return (
    <section aria-labelledby={headingId} className={CARD}>
      <h2 id={headingId} className='text-xl font-bold'>
        Household
      </h2>
      {loaded.status === 'loading' && (
        <CircularLoader size='sm' label='Loading your household' />
      )}
      {loaded.status === 'error' && (
        <Alert tone='error'>{loaded.message}</Alert>
      )}
      {loaded.status === 'ready' &&
        (loaded.state.household ? (
          <InHousehold household={loaded.state.household} />
        ) : (
          <NoHousehold invitations={loaded.state.invitations} />
        ))}
    </section>
  )
}
