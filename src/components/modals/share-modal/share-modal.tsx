import { RotateCcw } from 'lucide-react'
import { ShownLink } from './shown-link'
import { useShareLink } from './use-share-link'
import { Alert, Button, CircularLoader, Modal } from '@/components/common'
import { SHARE_LIMITS } from '@/constants'
import { useModals } from '@/hooks/use-modals'
import type { ShareModalProps } from './types'

/**
 * Share a copy: the person's link to a recipe, which anyone signed in who
 * opens it can add a copy of it to their recipes from, to copy, share or
 * stop. Opened again, it shows the same link until it stops working.
 */
export function ShareModal({ recipe, open = true }: Readonly<ShareModalProps>) {
  const { closeModal } = useModals()
  const link = useShareLink(recipe)
  const { state } = link

  const onClose = () => closeModal('ShareModal')

  return (
    <Modal title='Share a copy' isOpen={open} onClose={onClose}>
      <div className='flex flex-col gap-4'>
        <p className='text-text-primary'>
          {`Anyone signed in who opens this link can add a copy of this recipe to their recipes. The link works for ${SHARE_LIMITS.days} days.`}
        </p>
        {state.step === 'loading' && (
          <div className='py-6'>
            <CircularLoader label='Getting the link' />
          </div>
        )}
        {state.step === 'shown' && (
          <ShownLink
            url={state.url}
            expiresAt={state.expiresAt}
            copied={link.copied}
            canShareOut={link.canShareOut}
            stopping={link.stopping}
            problem={link.problem}
            onCopy={link.copy}
            onShare={link.share}
            onStop={link.stop}
          />
        )}
        {state.step === 'stopped' && (
          <>
            <p className='text-text-secondary'>
              Sharing stopped. The link no longer works.
            </p>
            <div>
              <Button onClick={link.askAgain}>Make a new link</Button>
            </div>
          </>
        )}
        {state.step === 'failed' && (
          <Alert
            tone='error'
            action={
              <Button
                variant='secondary'
                size='sm'
                icon={RotateCcw}
                onClick={link.askAgain}
              >
                Try again
              </Button>
            }
          >
            {state.message}
          </Alert>
        )}
      </div>
    </Modal>
  )
}
