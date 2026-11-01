'use client'

import { type Ref, useEffect, useRef, useState } from 'react'
import { Pencil } from 'lucide-react'
import { RenameHouseholdForm } from './rename-household-form'
import { HEADING } from './styles'
import { Button } from '@/components/common'
import type { Household } from '@/schemas/types'

/**
 * The household's name as the page's heading, with a form under it to
 * rename it, or to clear its name to go back to its members' names.
 */
export function HouseholdName({
  household,
  headingRef,
}: Readonly<{ household: Household; headingRef: Ref<HTMLHeadingElement> }>) {
  const renameButton = useRef<HTMLButtonElement>(null)
  // Back to Rename once the form closes, but not when the page first shows
  const refocus = useRef(false)
  const [renaming, setRenaming] = useState(false)

  useEffect(() => {
    if (renaming || !refocus.current) return
    refocus.current = false
    renameButton.current?.focus()
  }, [renaming])

  const close = () => {
    refocus.current = true
    setRenaming(false)
  }

  return (
    <header className='flex flex-col gap-3'>
      {/* Rename stays beside the name, even on a phone */}
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 flex-col'>
          <p className='text-sm font-semibold text-text-secondary'>
            Your household
          </p>
          <h1 ref={headingRef} tabIndex={-1} className={HEADING}>
            {household.displayName}
          </h1>
        </div>
        {!renaming && (
          <Button
            ref={renameButton}
            variant='secondary'
            size='sm'
            icon={Pencil}
            onClick={() => setRenaming(true)}
            className='mt-1'
          >
            Rename
          </Button>
        )}
      </div>
      {renaming && (
        <RenameHouseholdForm current={household.name} onClose={close} />
      )}
    </header>
  )
}
