import { Download, History, LogOut, UserRound, UsersRound } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { signOutOfThisDevice } from './sign-out'
import { Menu, type Option, usePopover } from '@/components/common'
import {
  installApp,
  useInstallState,
} from '@/components/install-app/install-state'
import type { Session } from 'next-auth'

// Where the person can go from their account button, and signing out
export function AccountMenu({ user }: Readonly<{ user: Session['user'] }>) {
  const router = useRouter()
  const { setOpen } = usePopover()
  const canInstall = useInstallState() === 'can-prompt'

  const goTo = (href: string) => () => {
    setOpen(false)
    router.push(href)
  }

  const options: Option[] = [
    {
      label: 'Household',
      icon: <UsersRound className='size-4' />,
      onClick: goTo('/household'),
    },
    {
      label: 'Cooked meals',
      icon: <History className='size-4' />,
      onClick: goTo('/cooked'),
    },
    {
      label: 'My account',
      icon: <UserRound className='size-4' />,
      onClick: goTo('/account'),
    },
    // Only when the browser's own install dialog can be shown, straight
    // from the tap. The account page says how to install it otherwise.
    ...(canInstall
      ? [
          {
            label: 'Install app',
            icon: <Download className='size-4' />,
            onClick: () => {
              installApp()
              setOpen(false)
            },
          },
        ]
      : []),
    {
      label: 'Log out',
      icon: <LogOut className='size-4' />,
      color: 'danger',
      divider: true,
      onClick: () => {
        setOpen(false)
        // Offline, nothing changes, as the banner says
        signOutOfThisDevice().catch(() => {})
      },
    },
  ]

  return (
    <Menu
      options={[
        {
          key: 'account',
          label: user?.name ?? undefined,
          showHeader: Boolean(user?.name),
          options,
        },
      ]}
    />
  )
}
