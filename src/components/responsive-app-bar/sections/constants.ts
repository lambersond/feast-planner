import type { AppBarPages } from './types'

export const PAGE_MAP: AppBarPages = {
  'meal-plan': {
    key: 'meal-plan',
    label: 'Meal plan',
    href: '/',
  },
  'my-recipes': {
    key: 'my-recipes',
    label: 'My recipes',
    href: '/my-recipes',
  },
  'shopping-list': {
    key: 'shopping-list',
    label: 'Shopping list',
    href: '/shopping-list',
  },
} as const
