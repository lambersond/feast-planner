import type { LabelProps } from './types'

export function Label({ children, text, required, labelProps }: Readonly<LabelProps>) {
  return (
    <label className='flex flex-col gap-1' {...labelProps}>
      <p>
        {text}
        {!!required && <sup className='ml-1'>*</sup>}
      </p>
      {children}
    </label>
  )
}
