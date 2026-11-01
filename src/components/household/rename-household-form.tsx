'use client'

import { type KeyboardEvent, useId } from 'react'
import { useRenameHousehold } from './use-rename-household'
import { Alert, Button, Input } from '@/components/common'
import { HOUSEHOLD_LIMITS } from '@/constants'

/**
 * A form to rename the household from its current name, or to clear its
 * name to go back to its members' names. It closes once it's saved, or on
 * Cancel or Escape while it isn't saving.
 */
export function RenameHouseholdForm({
  current,
  onClose,
}: Readonly<{ current: string; onClose: VoidFunction }>) {
  const fieldId = useId()
  const hintId = useId()
  const { name, setName, saving, error, save } = useRenameHousehold(
    current,
    onClose,
  )

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && !saving) onClose()
  }

  return (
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
            onClick={onClose}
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
  )
}
