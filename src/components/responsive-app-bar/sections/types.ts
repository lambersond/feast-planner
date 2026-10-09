export type Page = 'my-recipes'

export type AppBarItem<T> = {
  key: T
  label: string
  href: string
}

export type AppBarPages = Record<Page, AppBarItem<Page>>
