import LogoutOutlined from '@mui/icons-material/LogoutOutlined'
import Settings from '@mui/icons-material/Settings'
import { signOut } from 'next-auth/react'
import type { AppBarPages, AppBarSettings } from './types'

const logoff = () => {
  signOut()
}

export const PAGE_MAP: AppBarPages = {
  'my-recipes': {
    key: 'my-recipes',
    label: 'My Recipes',
    href: '/my-recipes',
  },
} as const

export const SETTING_MAP: AppBarSettings = {
  account: {
    key: 'account',
    label: 'My Account',
    href: 'account',
    Icon: Settings,
  },
  logout: {
    key: 'logout',
    label: 'Logout',
    href: '/',
    callback: logoff,
    Icon: LogoutOutlined,
  },
} as const
