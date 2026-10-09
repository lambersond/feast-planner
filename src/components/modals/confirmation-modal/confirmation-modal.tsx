import { useState } from 'react'
import { Alert } from '@/components/common/alert'
import { Button } from '@/components/common/button'
import { Modal, ModalFooter } from '@/components/common/modal'
import { useModals } from '@/hooks/use-modals'
import type { ConfirmationModalProps } from './types'

export function ConfirmationModal({
  title = 'Are you sure?',
  message = 'This can’t be undone.',
  confirmLabel = 'Confirm',
  onConfirm,
  open = true,
}: Readonly<ConfirmationModalProps>) {
  const { closeModal } = useModals()
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string>()

  const onClose = () => {
    if (!pending) closeModal('ConfirmationModal')
  }

  const handleConfirm = async () => {
    setPending(true)
    setFailure(undefined)
    try {
      await onConfirm()
      closeModal('ConfirmationModal')
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : 'That didn’t work. Try again.',
      )
      setPending(false)
    }
  }

  return (
    <Modal title={title} size='sm' isOpen={open} onClose={onClose}>
      <p className='text-sm text-slate-300'>{message}</p>
      {failure && (
        <Alert tone='error' className='mt-4'>
          {failure}
        </Alert>
      )}
      <ModalFooter>
        <Button
          variant='secondary'
          onClick={onClose}
          disabled={pending}
          autoFocus
        >
          Cancel
        </Button>
        <Button variant='danger' onClick={handleConfirm} loading={pending}>
          {confirmLabel}
        </Button>
      </ModalFooter>
    </Modal>
  )
}
