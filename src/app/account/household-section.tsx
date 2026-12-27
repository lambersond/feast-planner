import Link from 'next/link'
import { firstName, invitationsPhrase } from './utils'
import { Alert, buttonStyles, CircularLoader } from '@/components/common'
import { MemberPicture } from '@/components/household/member-picture'
import type { HouseholdSectionProps } from './types'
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
      <p className='text-lg font-bold wrap-anywhere'>{household.displayName}</p>
      <ul aria-label='Members' className='flex flex-col gap-3'>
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
 * The household the person is in, as loaded from what the bell and the
 * household page share: while it loads, why it couldn't, or what it is, or
 * how to make or join one.
 */
export function HouseholdSection({ loaded }: Readonly<HouseholdSectionProps>) {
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
