import { useId } from 'react'
import { Bell, BellOff } from 'lucide-react'
import { AddToHomeScreen } from './add-to-home-screen'
import { Alert, Button } from '@/components/common'
import type { PushControlsProps, Said } from './types'

const TEXT = 'text-text-secondary focus:outline-none'

const SAYS: Record<Said, string> = {
  unsupported: 'This browser can’t show notifications from Feast Planner.',
  blocked:
    'Notifications from Feast Planner are blocked on this device. To turn them back on, allow them for this site in your browser’s settings, or for Feast Planner in your phone’s settings.',
  off: 'Get a notification here when someone invites you to a household, joins yours, or plans meals for it.',
  on: 'Notifications are on for this device.',
}

/**
 * Whether notifications are on for this device, with the button to turn
 * them on or off, or what's stopping them, from usePushSettings.
 */
export function PushControls({ push }: Readonly<PushControlsProps>) {
  const textId = useId()
  const { state, busy, error, button, text, turnOn, turnOff } = push

  return (
    <>
      {state === 'add-to-home-screen' && <AddToHomeScreen />}
      {state !== 'checking' && state !== 'add-to-home-screen' && (
        <p id={textId} ref={text} tabIndex={-1} className={TEXT}>
          {SAYS[state]}
        </p>
      )}
      {state === 'off' && (
        <Button
          ref={button}
          icon={Bell}
          loading={busy}
          onClick={turnOn}
          aria-describedby={textId}
          className='self-start'
        >
          Turn on notifications
        </Button>
      )}
      {state === 'on' && (
        <Button
          ref={button}
          variant='secondary'
          icon={BellOff}
          loading={busy}
          onClick={turnOff}
          aria-describedby={textId}
          className='self-start'
        >
          Turn off
        </Button>
      )}
      {error && <Alert tone='error'>{error}</Alert>}
    </>
  )
}
