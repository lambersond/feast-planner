import { TextArea } from '@/components/common'
import type { CopyBoxProps } from './types'

/**
 * Text to copy by hand, as when the browser wouldn't let Feast Planner copy
 * it: read-only, and all of it selected once it's focused.
 */
export function CopyBox({ ref, name, label, text }: Readonly<CopyBoxProps>) {
  return (
    <TextArea
      ref={ref}
      name={name}
      label={label}
      value={text}
      readOnly
      hideError
      onFocus={event => event.currentTarget.select()}
      className='max-h-60 min-h-24 text-sm field-sizing-content'
    />
  )
}
