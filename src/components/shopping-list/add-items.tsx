'use client'

import { useId } from 'react'
import { Mic, Plus } from 'lucide-react'
import { JustForMeSwitch } from './just-for-me-switch'
import { ToAdd } from './to-add'
import { useAddItems } from './use-add-items'
import { Alert, Button, Input } from '@/components/common'
import type { AddItemsProps } from './types'

/**
 * Adds things to the shopping list that no recipe needs, typed or said, one
 * or several at once: in a household, to its list, or just for the person.
 */
export function AddItems(props: Readonly<AddItemsProps>) {
  const fieldId = useId()
  const {
    justForMe,
    chooseJustForMe,
    text,
    names,
    rest,
    saving,
    error,
    status,
    supported,
    listening,
    refs,
    dictate,
    drop,
    onChange,
    add,
  } = useAddItems(props)

  return (
    <form onSubmit={add} noValidate className='flex flex-col gap-2'>
      <div className='flex items-end gap-2'>
        <Input
          ref={props.fieldRef}
          name={fieldId}
          label='Add to the list'
          type='text'
          enterKeyHint='done'
          autoComplete='off'
          autoCapitalize='sentences'
          placeholder='Paper towels, bananas…'
          // Not read-only while adding: a phone hides its keyboard for that,
          // and doesn't bring it back after
          value={text}
          onChange={onChange}
          hideError
          containerClassName='min-w-0 flex-1'
          className='h-11'
        />
        {supported && (
          <Button
            ref={refs.microphone}
            variant={listening ? 'primary' : 'secondary'}
            icon={Mic}
            aria-label='Dictate'
            aria-pressed={listening}
            disabled={saving}
            onClick={dictate}
          />
        )}
        {/* It doesn't wrap, so on a phone the field gives way to "Add all 20" */}
        <Button
          ref={refs.addButton}
          type='submit'
          icon={Plus}
          loading={saving}
          disabled={names.length === 0}
        >
          {names.length > 1 ? `Add all ${names.length}` : 'Add'}
        </Button>
      </div>
      {props.inHousehold && (
        <JustForMeSwitch on={justForMe} onChange={chooseJustForMe} />
      )}
      {names.length > 1 && (
        <ToAdd
          names={names}
          left={rest.length}
          saving={saving}
          onDrop={drop}
          listRef={refs.preview}
        />
      )}
      <p role='status' className='text-sm text-text-secondary wrap-anywhere'>
        {status}
      </p>
      {error && <Alert tone='error'>{error}</Alert>}
    </form>
  )
}
