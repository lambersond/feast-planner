import { Button } from '@/components/common'
import type { HouseholdInvite } from '@/schemas/types'

/** An invitation the household sent, with a way to cancel it when it can be. */
export function WaitingInvite({
  invite,
  cancelling,
  onCancel,
}: Readonly<{
  invite: HouseholdInvite
  cancelling: boolean
  onCancel: VoidFunction
}>) {
  return (
    <li className='flex items-center gap-3 py-3'>
      {/* Addresses can be long without a space */}
      <p className='min-w-0 flex-1 text-text-secondary wrap-anywhere'>
        <span className='font-semibold text-text-primary'>{invite.email}</span>
        {`, invited by ${invite.invitedBy || 'a member'}, waiting for an answer`}
      </p>
      {invite.canCancel && (
        <Button
          variant='secondary'
          size='sm'
          data-invite={invite.id}
          aria-label={`Cancel the invitation to ${invite.email}`}
          loading={cancelling}
          onClick={onCancel}
        >
          Cancel
        </Button>
      )}
    </li>
  )
}
