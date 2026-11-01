'use client'

import { useId } from 'react'
import Link from 'next/link'
import { CARD } from './styles'
import { firstName, invitationsPhrase } from './utils'
import { Alert, buttonStyles, CircularLoader } from '@/components/common'
import { MemberPicture } from '@/components/household/member-picture'
import { useHouseholdState } from '@/hooks/household-state'
import type { LoadedHousehold } from '@/hooks/types'
import type { Household, Invitation } from '@/schemas/types'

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

/** The household as loaded: while it loads, why it couldn't, or what it is. */
function LoadedSummary({ loaded }: Readonly<{ loaded: LoadedHousehold }>) {
  if (loaded.status === 'loading') {
    return <CircularLoader size='sm' label='Loading your household' />
  }
  if (loaded.status === 'error') {
    return <Alert tone='error'>{loaded.message}</Alert>
  }

  const { household, invitations } = loaded.state
  if (household) return <InHousehold household={household} />
  return <NoHousehold invitations={invitations} />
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
      <LoadedSummary loaded={loaded} />
    </section>
  )
}
