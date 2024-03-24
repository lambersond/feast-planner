import { Size } from './types'

export const Sizes: Record<Size, string> = {
  sm: 'h-8 w-8 p-1 md:p-1 md:h-10 md:w-10 md:p-2',
  md: 'h-12 w-12 p-2 md:p-2 md:h-12 md:w-12 md:px-2',
  lg: 'h-16 w-16 p-4 md:p-4 md:h-16 md:w-16 md:px-4',
} as const
