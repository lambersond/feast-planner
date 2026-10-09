import type { AppBarPages } from './types'

export const PAGE_MAP: AppBarPages = {
  'my-recipes': {
    key: 'my-recipes',
    label: 'My recipes',
    href: '/my-recipes',
  },
} as const
