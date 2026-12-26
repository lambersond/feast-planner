import { Plus } from 'lucide-react'
import { foundMessage } from '../utils'
import { useReceiptReview } from './use-receipt-review'
import { Alert, Button, ModalFooter, TickList } from '@/components/common'
import { addToPantryLabel } from '@/utils/pantry-messages'
import type { ReceiptReviewProps } from './types'

// Focus comes to what was found as it shows, as the button that read it
// goes. Kept out of the component, so it's the same function each render,
// which React calls once.
const focusOnShow = (element: HTMLElement | null) => element?.focus()

/**
 * What was read off a receipt, every row unticked to start, with a note on
 * the ones the AI wasn't sure of, to tick what to keep and add it to the
 * pantry.
 */
export function ReceiptReview(props: Readonly<ReceiptReviewProps>) {
  const { found, onClose } = props
  const { rows, ticked, allTicked, saving, error, toggle, tickAll, add } =
    useReceiptReview(props)

  return (
    <div className='flex flex-col gap-3'>
      <p
        ref={focusOnShow}
        tabIndex={-1}
        className='text-text-secondary outline-none'
      >
        {foundMessage(rows.length, found.more)}
      </p>
      <TickList
        rows={rows}
        ticked={ticked}
        onToggle={toggle}
        allTicked={allTicked}
        onTickAll={tickAll}
      />
      <ModalFooter>
        {/* In the footer, so it's in sight beside Add wherever the list is
            scrolled */}
        {error && (
          <Alert tone='error' className='w-full'>
            {error}
          </Alert>
        )}
        <Button variant='secondary' disabled={saving} onClick={onClose}>
          Cancel
        </Button>
        <Button
          icon={Plus}
          loading={saving}
          disabled={ticked.length === 0}
          onClick={add}
        >
          {addToPantryLabel(ticked.length)}
        </Button>
      </ModalFooter>
    </div>
  )
}
