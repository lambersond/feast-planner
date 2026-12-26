import { useDatesForm } from './use-dates-form'
import { Alert, Button, Input, Modal, ModalFooter } from '@/components/common'
import { DAY_RANGE } from '@/constants'
import type { DatesPanelProps } from './types'

// Not at the field's centre, as some phones draw a date, and as tall as a
// finger needs, as an empty one can shrink in Safari
const DATE_FIELD = 'min-h-11 text-left'

/**
 * Edit dates: the day something was stored, already filled in, and the day
 * it expires, which can be empty, each in the browser's own date field.
 * Save closes it once they're saved, or says why they couldn't be. A stray
 * tap outside doesn't throw the dates picked away.
 */
export function DatesPanel(props: Readonly<DatesPanelProps>) {
  const { item, today, onClose } = props
  const {
    storedOn,
    expiresOn,
    problems,
    saving,
    error,
    refs,
    changeStoredOn,
    changeExpiresOn,
    clear,
    save,
  } = useDatesForm(props)

  // Names people add can be long without a space
  return (
    <Modal
      title={`Dates for ${item.name}`}
      headerClassName='wrap-anywhere'
      isOpen
      onClose={onClose}
      closeOnBackdropClick={false}
    >
      <div className='flex flex-col'>
        <Input
          ref={refs.storedOn}
          type='date'
          name='stored-on'
          label='Stored on'
          value={storedOn}
          min={DAY_RANGE.first}
          max={today}
          error={problems.storedOn}
          onChange={event => changeStoredOn(event.target.value)}
          className={DATE_FIELD}
        />
        <Input
          ref={refs.expiresOn}
          type='date'
          name='expires-on'
          label='Expires on'
          value={expiresOn}
          min={DAY_RANGE.first}
          max={DAY_RANGE.last}
          hint='The date on the pack, or your best guess.'
          error={problems.expiresOn}
          onChange={event => changeExpiresOn(event.target.value)}
          className={DATE_FIELD}
        />
        {expiresOn && (
          <Button variant='ghost' onClick={clear} className='self-start'>
            No expiry date
          </Button>
        )}
      </div>
      <ModalFooter>
        {/* In the footer, so it's in sight beside Save */}
        {error && (
          <Alert tone='error' className='w-full'>
            {error}
          </Alert>
        )}
        <Button variant='secondary' disabled={saving} onClick={onClose}>
          Cancel
        </Button>
        <Button ref={refs.save} loading={saving} onClick={save}>
          Save
        </Button>
      </ModalFooter>
    </Modal>
  )
}
