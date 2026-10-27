import { Download, History, LogOut, UserRound, UsersRound } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { type Session } from 'next-auth'
import { signOut } from 'next-auth/react'
import { Menu, type Option, Popover, usePopover } from '@/components/common'
import { resetHouseholdState } from '@/components/household/household-state'
import {
  installApp,
  useInstallState,
} from '@/components/install-app/install-state'
import { forgetThisDevice } from '@/utils/push-device'

// The longest signing out waits for this device to be forgotten for push
const FORGET_DEVICE_WAIT_MS = 1000

// Stops notifications to this device before signing out, as whoever signs
// in next shouldn't get them, without holding signing out up when that's
// slow or fails
async function signOutOfThisDevice() {
  let timer: ReturnType<typeof setTimeout> | undefined
  const waited = new Promise<void>(resolve => {
    timer = setTimeout(resolve, FORGET_DEVICE_WAIT_MS)
  })
  await Promise.race([forgetThisDevice().catch(() => {}), waited])
  clearTimeout(timer)
  // Nothing of their household stays on screen while it signs out
  resetHouseholdState()
  signOut({ callbackUrl: '/' })
}

function Avatar({ user }: Readonly<{ user: Session['user'] }>) {
  if (user?.image) {
    return (
      <Image
        src={user.image}
        alt=''
        width={36}
        height={36}
        className='size-9 rounded-full border border-border-light'
      />
    )
  }

  const initial = user?.name?.trim().charAt(0).toUpperCase()
  return (
    <span className='grid size-9 place-items-center rounded-full border border-border-light bg-card text-sm font-semibold text-text-primary'>
      {initial || <UserRound className='size-5' />}
    </span>
  )
}

function AccountMenu({ user }: Readonly<{ user: Session['user'] }>) {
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
        signOutOfThisDevice()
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

export default function UserSettings({
  user,
}: Readonly<{ user: Session['user'] }>) {
  return (
    <Popover
      asChild
      placement='bottom-end'
      content={<AccountMenu user={user} />}
    >
      <button
        type='button'
        aria-label='Account'
        className='flex cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
      >
        <Avatar user={user} />
      </button>
    </Popover>
  )
}
