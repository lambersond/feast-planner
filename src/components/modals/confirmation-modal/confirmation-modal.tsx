import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import { Modal } from '../../common/modal'
import { useModals } from '@/hooks/use-modals'
import type { ConfirmationModalProps } from './types'

export function ConfirmationModal({
  onConfirm,
  open = true,
}: Readonly<ConfirmationModalProps>) {
  const { closeModal } = useModals()

  const onClose = () => {
    closeModal('ConfirmationModal')
  }

  const handleConfirm = () => {
    onConfirm()
    onClose()
  }

  return (
    <Modal title='Confirmation' isOpen={open} onClose={onClose}>
      <Typography>Are you sure you? This action cannot be undone.</Typography>
      <div className='flex justify-end mt-4'>
        <Button onClick={onClose} variant='outlined'>
          Cancel
        </Button>
        <Button
          onClick={handleConfirm}
          variant='contained'
          color='error'
          className='ml-2'
        >
          Confirm
        </Button>
      </div>
    </Modal>
  )
}
