import type { AppBarPages } from './types'

export const PAGE_MAP: AppBarPages = {
  'meal-plan': {
    key: 'meal-plan',
    label: 'Meal plan',
    shortLabel: 'Plan',
    href: '/',
  },
  week: {
    key: 'week',
    label: 'Week',
    shortLabel: 'Week',
    href: '/week',
  },
  'my-recipes': {
    key: 'my-recipes',
    label: 'My recipes',
    shortLabel: 'Recipes',
    href: '/my-recipes',
  },
  'shopping-list': {
    key: 'shopping-list',
    label: 'Shopping list',
    shortLabel: 'List',
    href: '/shopping-list',
  },
} as const
