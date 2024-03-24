import type { SVGAttributes } from 'react'

export function ExpandMoreIcon(props: Readonly<SVGAttributes<SVGElement>>) {
  return (
    <svg width='24' height='24' viewBox='0 0 24 24' {...props} data-testid='ExpandMoreIcon'>
      <path
        fill='currentColor'
        d='M15.88 9.29 12 13.17 8.12 9.29a.9959.9959 0 0 0-1.41 0c-.39.39-.39 1.02 0 1.41l4.59 4.59c.39.39 1.02.39 1.41 0l4.59-4.59c.39-.39.39-1.02 0-1.41-.39-.38-1.03-.39-1.42 0'
      />
    </svg>
  )
}
