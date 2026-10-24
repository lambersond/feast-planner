'use client'

import {
  type FormEvent,
  type KeyboardEvent,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { Pencil } from 'lucide-react'
import { updateHouseholdState } from './household-state'
import { Alert, Button, Input } from '@/components/common'
import { HOUSEHOLD_LIMITS } from '@/constants'
import { renameHousehold } from '@/utils/household-api'
import type { Household } from '@/schemas/household-schema'

/** The page's heading for a household. */
export const HEADING = 'font-display text-3xl wrap-anywhere outline-none'

/**
 * The household's name as the page's heading, with a form under it to
 * rename it, or to clear its name to go back to its members' names.
 */
export function HouseholdName({
  household,
  headingRef,
}: Readonly<{ household: Household; headingRef: Ref<HTMLHeadingElement> }>) {
  const fieldId = useId()
  const hintId = useId()
  const renameButton = useRef<HTMLButtonElement>(null)
  // Back to Rename once the form closes, but not when the page first shows
  const refocus = useRef(false)
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (renaming || !refocus.current) return
    refocus.current = false
    renameButton.current?.focus()
  }, [renaming])

  const open = () => {
    setName(household.name)
    setError(undefined)
    setRenaming(true)
  }

  const close = () => {
    refocus.current = true
    setRenaming(false)
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError(undefined)
    try {
      const renamed = await renameHousehold(name.trim())
      updateHouseholdState(state => ({ ...state, household: renamed }))
      close()
    } catch (error_) {
      setError(
        error_ instanceof Error
          ? error_.message
          : 'That name couldn’t be saved. Try again.',
      )
    }
    setSaving(false)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && !saving) close()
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
            onClick={open}
            className='mt-1'
          >
            Rename
          </Button>
        )}
      </div>
      {renaming && (
        <form
          onSubmit={save}
          noValidate
          aria-label='Rename your household'
          className='flex flex-col gap-2'
        >
          <div className='flex flex-col gap-2 sm:flex-row sm:items-end'>
            <Input
              name={fieldId}
              label='Household name'
              type='text'
              value={name}
              onChange={event => setName(event.target.value)}
              onKeyDown={onKeyDown}
              maxLength={HOUSEHOLD_LIMITS.nameLength}
              autoComplete='off'
              autoCapitalize='words'
              enterKeyHint='done'
              autoFocus
              aria-describedby={hintId}
              hideError
              containerClassName='min-w-0 flex-1'
              className='h-11'
            />
            <div className='flex gap-2'>
              <Button type='submit' loading={saving} className='max-sm:flex-1'>
                Save
              </Button>
              <Button
                variant='secondary'
                disabled={saving}
                onClick={close}
                className='max-sm:flex-1'
              >
                Cancel
              </Button>
            </div>
          </div>
          <p id={hintId} className='text-sm text-text-secondary'>
            Leave it empty to name it after the people in it.
          </p>
          {error && <Alert tone='error'>{error}</Alert>}
        </form>
      )}
    </header>
  )
}
