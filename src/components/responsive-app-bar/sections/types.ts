export type Page = 'meal-plan' | 'week' | 'my-recipes' | 'shopping-list'

export type AppBarItem<T> = {
  key: T
  label: string
  href: string
}

export type AppBarPages = Record<Page, AppBarItem<Page>>
