import type { TextAreaInputProps } from './types'

export function TextAreaInput({ onChange, className, textAreaProps }: TextAreaInputProps) {
  return (
    <div className={`flex p-2 gap-2 rounded-lg bg-gray-800 ${className}`}>
      <textarea
        onChange={onChange}
        className='bg-transparent outline-none w-full'
        {...textAreaProps}
      />
    </div>
  )
}
