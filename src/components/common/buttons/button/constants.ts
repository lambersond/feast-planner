import type { Size, Variant } from './types'

export const variants: Record<Variant, string> = {
  primary: 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-600 text-white focus:ring-2 ',
  secondary: 'bg-gray-600 hover:bg-gray-700 focus:ring-gray-600 text-white focus:ring-2 ',
  text: 'bg-transparent hover:bg-gray-100/10 text-blue-400 hover:text-blue-300',
  icon: 'bg-transparent hover:bg-gray-100/10 text-white',
}

export const sizes: Record<Size, string> = {
  sm: 'py-1 px-2 rounded-md',
  md: 'py-2 px-4 rounded-lg',
  lg: 'py-3 px-6 rounded-xl',
  icon: 'rounded-full',
}

export const classNames =
  'flex justify-center items-center gap-2 overflow-hidden relative transition-colors duration-300 ease-in-out focus:outline-none focus:ring-opacity-50'
