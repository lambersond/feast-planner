'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { LogOut, UserRound } from 'lucide-react'
import Image from 'next/image'
import {
  loadHouseholdState,
  updateHousehold,
  updateHouseholdState,
} from './household-state'
import { CARD, CARD_HEADING } from './styles'
import { Button } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import { removeMember } from '@/utils/household-api'
import type { Household, HouseholdMember } from '@/schemas/household-schema'

/** A member's name, or "A member" for someone without one. */
export const memberName = (member: HouseholdMember) =>
  member.name.trim() || 'A member'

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
  const { openModal } = useModals()
  const heading = useRef<HTMLHeadingElement>(null)
  const list = useRef<HTMLUListElement>(null)
  // Who was removed, and where their Remove button was, as it goes with them
  const removedFrom = useRef<{ userId: number; index: number }>(undefined)
  const [removed, setRemoved] = useState('')

  // Once they've gone, focus moves to the next Remove button, or to the
  // heading when there's none, rather than being lost with theirs
  useEffect(() => {
    const from = removedFrom.current
    const gone = (userId: number) =>
      !household.members.some(member => member.userId === userId)
    if (!from || !gone(from.userId)) return
    removedFrom.current = undefined
    const buttons = [
      ...(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? []),
    ]
    const next = buttons[Math.min(from.index, buttons.length - 1)]
    ;(next ?? heading.current)?.focus()
  })

  const confirmRemove = (member: HouseholdMember, index: number) => {
    const name = memberName(member)
    openModal('ConfirmationModal', {
      title: `Remove ${name}?`,
      message: `${name} won’t be in your household anymore. You can invite them again.`,
      confirmLabel: 'Remove',
      onConfirm: async () => {
        await removeMember(member.userId)
        removedFrom.current = { userId: member.userId, index }
        setRemoved(`${name} was removed.`)
        updateHousehold(shown => ({
          ...shown,
          members: shown.members.filter(
            other => other.userId !== member.userId,
          ),
        }))
        // Its name can be its members' names, which the API puts together
        loadHouseholdState()
      },
    })
  }

  // Only the owner can remove anyone, and not themselves
  const removable = household.youOwn
    ? household.members.filter(member => !member.you)
    : []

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
                onClick={() => confirmRemove(member, removable.indexOf(member))}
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

// What leaving means: for the owner, who'll own it next, the member who
// joined earliest, or that it goes when they're the last one in it
function leavingMessage(household: Household) {
  if (!household.youOwn) {
    return 'You won’t be in this household anymore. Someone in it can invite you again.'
  }
  const [next] = household.members
    .filter(member => !member.you)
    .toSorted((a, b) => a.joinedAt.localeCompare(b.joinedAt))
  if (!next) {
    return 'You’re the last one in it, so the household and its invitations will be deleted.'
  }
  return `You won’t be in this household anymore, and ${memberName(next)} will become its owner.`
}

/** Leaves the household, once the person has said they're sure. */
export function LeaveHousehold({
  household,
}: Readonly<{ household: Household }>) {
  const { openModal } = useModals()
  const you = household.members.find(member => member.you)

  if (!you) return

  const confirmLeave = () => {
    openModal('ConfirmationModal', {
      title: 'Leave your household?',
      message: leavingMessage(household),
      confirmLabel: 'Leave household',
      onConfirm: async () => {
        await removeMember(you.userId)
        updateHouseholdState(state => ({ ...state, household: undefined }))
        loadHouseholdState()
      },
    })
  }

  return (
    <div>
      <Button variant='danger-ghost' icon={LogOut} onClick={confirmLeave}>
        Leave household
      </Button>
    </div>
  )
}
