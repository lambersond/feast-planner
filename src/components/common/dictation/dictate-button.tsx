import { Mic } from 'lucide-react'
import { Button } from '../button'
import type { DictateButtonProps } from './types'

/** The microphone beside an add field, pressed while it's listening. */
export function DictateButton({
  ref,
  listening,
  disabled,
  onClick,
}: Readonly<DictateButtonProps>) {
  return (
    <Button
      ref={ref}
      variant={listening ? 'primary' : 'secondary'}
      icon={Mic}
      aria-label='Dictate'
      aria-pressed={listening}
      disabled={disabled}
      onClick={onClick}
    />
  )
}
