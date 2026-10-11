import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  History,
  LogOut,
  ShoppingCart,
  UserRound,
} from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { type Session } from 'next-auth'
import { signOut } from 'next-auth/react'
import { PAGE_MAP } from './constants'
import { Menu, type Option, Popover, usePopover } from '@/components/common'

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

  const goTo = (href: string) => () => {
    setOpen(false)
    router.push(href)
  }

  const options: Option[] = [
    // Phones have no room for the main navigation, so it lives here
    {
      label: PAGE_MAP['meal-plan'].label,
      icon: <CalendarDays className='size-4' />,
      onClick: goTo(PAGE_MAP['meal-plan'].href),
      className: 'md:hidden',
    },
    {
      label: PAGE_MAP.week.label,
      icon: <CalendarRange className='size-4' />,
      onClick: goTo(PAGE_MAP.week.href),
      className: 'md:hidden',
    },
    {
      label: PAGE_MAP['my-recipes'].label,
      icon: <BookOpen className='size-4' />,
      onClick: goTo(PAGE_MAP['my-recipes'].href),
      className: 'md:hidden',
    },
    {
      label: PAGE_MAP['shopping-list'].label,
      icon: <ShoppingCart className='size-4' />,
      onClick: goTo(PAGE_MAP['shopping-list'].href),
      className: 'md:hidden',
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
    {
      label: 'Log out',
      icon: <LogOut className='size-4' />,
      color: 'danger',
      divider: true,
      onClick: () => signOut({ callbackUrl: '/' }),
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
