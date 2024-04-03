import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import { Modal } from '../../common/modal'
import type { ConfirmationModalProps } from './types'

export function ConfirmationModal({
  onClose,
  onConfirm,
  open = true,
}: Readonly<ConfirmationModalProps>) {
  return (
    <Modal title='Confirmation' isOpen={open} onClose={onClose}>
      <Typography>Are you sure you? This action cannot be undone.</Typography>
      <div className='flex justify-end mt-4'>
        <Button onClick={onClose} variant='outlined'>
          Cancel
        </Button>
        <Button onClick={onConfirm} variant='contained' color='error' className='ml-2'>
          Confirm
        </Button>
      </div>
    </Modal>
  )
}
