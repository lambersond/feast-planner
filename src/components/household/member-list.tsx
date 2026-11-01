'use client'

import { useId } from 'react'
import { MemberPicture } from './member-picture'
import { CARD, CARD_HEADING } from './styles'
import { useMemberRemoval } from './use-member-removal'
import { memberName, removableMembers } from './utils'
import { Button } from '@/components/common'
import type { Household } from '@/schemas/types'

function Tag({ children }: Readonly<{ children: string }>) {
  return (
    <span className='rounded-md bg-tertiary px-2 py-0.5 text-xs font-semibold text-text-secondary'>
      {children}
    </span>
  )
}

/**
 * Who's in the household, the owner first. The owner can remove anyone
 * else, once they've said they're sure.
 */
export function MemberList({ household }: Readonly<{ household: Household }>) {
  const headingId = useId()
  const { heading, list, removed, confirmRemove } = useMemberRemoval(household)
  const removable = removableMembers(household)

  return (
    <section aria-labelledby={headingId} className={CARD}>
      <h2
        id={headingId}
        ref={heading}
        tabIndex={-1}
        className={`${CARD_HEADING} outline-none`}
      >
        Members
      </h2>
      <ul ref={list} className='-my-2 divide-y divide-border-light'>
        {household.members.map(member => (
          <li key={member.userId} className='flex items-center gap-3 py-3'>
            <MemberPicture member={member} />
            <div className='flex min-w-0 flex-1 flex-col gap-1'>
              <span className='font-semibold wrap-anywhere'>
                {memberName(member)}
              </span>
              {(member.owner || member.you) && (
                <span className='flex flex-wrap gap-1.5'>
                  {member.owner && <Tag>Owner</Tag>}
                  {member.you && <Tag>You</Tag>}
                </span>
              )}
            </div>
            {removable.includes(member) && (
              <Button
                variant='danger-ghost'
                size='sm'
                aria-label={`Remove ${memberName(member)}`}
                onClick={() => confirmRemove(member)}
              >
                Remove
              </Button>
            )}
          </li>
        ))}
      </ul>
      {/* Always there, so what's said in it is announced */}
      <p role='status' className='sr-only'>
        {removed}
      </p>
    </section>
  )
}
