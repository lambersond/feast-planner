export type Page = 'meal-plan' | 'my-recipes'

export type AppBarItem<T> = {
  key: T
  label: string
  href: string
}

export type AppBarPages = Record<Page, AppBarItem<Page>>
