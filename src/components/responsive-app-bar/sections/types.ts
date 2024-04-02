import type { ComponentType } from 'react'

export type Setting = 'logout' | 'account'
export type Page = 'my-recipes'

export type AppBarItem<T> = {
  key: T
  label: string
  href: string
}

export type AppBarSettingItem<T> = AppBarItem<T> & {
  Icon: ComponentType
  callback?: VoidFunction
}

export type AppBarSettings = Record<Setting, AppBarSettingItem<Setting>>
export type AppBarPages = Record<Page, AppBarItem<Page>>
