import type { SVGAttributes } from 'react'

export function ArrowOutwardIcon(props: Readonly<SVGAttributes<SVGElement>>) {
  return (
    <svg width='24' height='24' viewBox='0 0 24 24' {...props} data-testid='ArrowOutwardIcon'>
      <path
        fill='currentColor'
        d='M6 7c0 .55.45 1 1 1h7.59l-8.88 8.88c-.39.39-.39 1.02 0 1.41.39.39 1.02.39 1.41 0L16 9.41V17c0 .55.45 1 1 1s1-.45 1-1V7c0-.55-.45-1-1-1H7c-.55 0-1 .45-1 1'
      />
    </svg>
  )
}
