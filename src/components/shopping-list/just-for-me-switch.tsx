import { useId } from 'react'
import { Switch } from '@/components/common'
import type { JustForMeSwitchProps } from './types'

// Beside the field, whether what's added goes on the person's own list,
// which only they see, rather than the household's
export function JustForMeSwitch({
  on,
  onChange,
}: Readonly<JustForMeSwitchProps>) {
  const name = useId()

  return (
    <Switch
      name={name}
      role='switch'
      size='lg'
      label='Just for me'
      labelSize='sm'
      labelClassName='min-h-11 self-start font-semibold text-text-secondary'
      checked={on}
      onChange={event => onChange(event.target.checked)}
    />
  )
}
