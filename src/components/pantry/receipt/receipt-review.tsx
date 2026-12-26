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
export function ReceiptReview({
  found,
  onAdd,
  onClose,
}: Readonly<ReceiptReviewProps>) {
  const { rows, ticked, allTicked, saving, error, toggle, tickAll, add } =
    useReceiptReview({ found, onAdd, onClose })

  return (
    <div className='flex flex-col gap-3'>
      <p
        ref={focusOnShow}
        tabIndex={-1}
        className='text-text-secondary outline-none'
      >
        {foundMessage(rows.length, found.more)}
      </p>
      <Button variant='ghost' onClick={tickAll} className='self-start'>
        {allTicked ? 'Untick all' : 'Tick all'}
      </Button>
      <TickList rows={rows} ticked={ticked} onToggle={toggle} />
      {error && <Alert tone='error'>{error}</Alert>}
      <ModalFooter>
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
