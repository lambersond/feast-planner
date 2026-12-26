import { PencilLine } from 'lucide-react'
import { readReceiptLabel } from '../utils'
import { ReceiptReview } from './receipt-review'
import { useReceiptImport } from './use-receipt-import'
import { Alert, Button, Modal, PhotoPicker } from '@/components/common'
import { PHOTO_LIMITS } from '@/constants'
import type { ReceiptImportProps } from './types'

/**
 * The Add from a receipt panel: photos of a receipt, taken with the camera
 * on a phone or tablet, or chosen from the device, a long one in parts,
 * which the app's AI reads; then what it read, to tick what to keep and add
 * it to the pantry. The photos are made smaller first, and only read: the
 * server doesn't keep them. A stray tap outside doesn't throw the photos or
 * ticks away.
 */
export function ReceiptImport({
  onAdd,
  onClose,
  onTypeThemIn,
}: Readonly<ReceiptImportProps>) {
  const {
    photos,
    preparing,
    reading,
    error,
    failedRead,
    found,
    closed,
    add,
    remove,
    read,
  } = useReceiptImport()

  const help = found ? undefined : (
    <p className='text-sm text-text-secondary'>
      Take a photo of your receipt, flat and in good light, without flash. A
      long one can take up to {PHOTO_LIMITS.count} photos, top to bottom.
    </p>
  )
  const typeThemIn = failedRead ? (
    <Button
      variant='secondary'
      size='sm'
      icon={PencilLine}
      onClick={onTypeThemIn}
    >
      Type them in
    </Button>
  ) : undefined

  return (
    <Modal
      title='Add from a receipt'
      subtitle={help}
      isOpen
      onClose={onClose}
      closeOnBackdropClick={false}
    >
      {found ? (
        <ReceiptReview
          found={found}
          closed={closed}
          onAdd={onAdd}
          onClose={onClose}
        />
      ) : (
        <div className='flex flex-col gap-3'>
          <PhotoPicker
            photos={photos}
            preparing={preparing}
            disabled={reading}
            onAdd={add}
            onRemove={remove}
            subject='the receipt'
          />
          <p className='text-[0.8125rem] text-text-tertiary'>
            Feast Planner sends the photo to an AI model to read it, and doesn’t
            keep it. Only the names you tick are saved. The top and bottom of a
            receipt show the store and card details: you can leave them out of
            the photo.
          </p>

          {photos.length > 0 && (
            <Button
              size='lg'
              loading={reading}
              disabled={preparing}
              onClick={read}
              className='w-full'
            >
              {reading ? 'Reading receipt…' : readReceiptLabel(photos.length)}
            </Button>
          )}
          {/* There before the read, so screen readers say it starts */}
          <p
            role='status'
            className='text-sm text-text-secondary empty:sr-only'
          >
            {reading && 'Reading the receipt. This can take up to a minute.'}
          </p>

          {error && (
            <Alert tone='warning' action={typeThemIn}>
              {error}
            </Alert>
          )}

          <Button variant='ghost' onClick={onClose} className='self-start'>
            Cancel
          </Button>
        </div>
      )}
    </Modal>
  )
}
