import type { TextInputProps } from './types'

export function TextInput({ onChange, className, inputProps }: TextInputProps) {
  return (
    <div className={`flex p-2 gap-2 rounded-lg bg-gray-800 ${className}`}>
      <input onChange={onChange} className='bg-transparent outline-none w-full' {...inputProps} />
    </div>
  )
}
