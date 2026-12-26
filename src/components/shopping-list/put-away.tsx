import { useId } from 'react'
import { Plus } from 'lucide-react'
import {
  Alert,
  Button,
  Modal,
  ModalFooter,
  TickList,
} from '@/components/common'
import { addToPantryLabel } from '@/utils/pantry-messages'
import type { PutAwayProps } from './types'

/**
 * Put in pantry, after a shop: at the end of the list, so it doesn't push
 * what's to buy down in the shop, the card that offers it, with Not now;
 * the panel to tick what to keep, every row unticked to start, and add it;
 * and what the add did, said where the card was.
 */
export function PutAway({ putAway }: Readonly<PutAwayProps>) {
  const headingId = useId()
  const {
    offering,
    open,
    rows,
    ticked,
    allTicked,
    saving,
    error,
    said,
    saidRef,
    openPanel,
    notNow,
    toggle,
    tickAll,
    add,
    close,
  } = putAway

  return (
    <>
      {offering && (
        <section
          aria-labelledby={headingId}
          className='flex flex-col gap-3 rounded-2xl border border-border-light bg-card p-4'
        >
          <h2 id={headingId} className='text-lg font-semibold'>
            Home from the shop?
          </h2>
          <p className='text-text-secondary'>
            Put what you’ll keep in your pantry, so your next list leaves it
            off.
          </p>
          <div className='flex flex-wrap gap-2'>
            <Button onClick={openPanel}>Put in pantry</Button>
            <Button variant='ghost' onClick={notNow}>
              Not now
            </Button>
          </div>
        </section>
      )}
      {/* Always on the page, out of the way while empty, so what an add did
          is announced. Focus comes to it when the card goes. Names people
          add can be long without a space. */}
      <div role='status' className='empty:absolute'>
        {said && (
          <Alert tone='success' live={false}>
            <p
              ref={saidRef}
              tabIndex={-1}
              className='wrap-anywhere focus:outline-none'
            >
              {said}
            </p>
          </Alert>
        )}
      </div>
      {/* A stray tap outside doesn't throw the ticks away */}
      <Modal
        title='Put in your pantry'
        subtitle={
          <p className='text-sm text-text-secondary'>
            Tick what you’ll still have after this week’s meals, such as oil,
            spices or rice.
          </p>
        }
        isOpen={open}
        onClose={close}
        closeOnBackdropClick={false}
      >
        <div className='flex flex-col gap-3'>
          <TickList
            rows={rows}
            ticked={ticked}
            onToggle={toggle}
            allTicked={allTicked}
            onTickAll={tickAll}
          />
          <ModalFooter>
            {/* In the footer, so it's in sight beside Add wherever the list
                is scrolled */}
            {error && (
              <Alert tone='error' className='w-full'>
                {error}
              </Alert>
            )}
            <Button variant='secondary' disabled={saving} onClick={close}>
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
      </Modal>
    </>
  )
}
