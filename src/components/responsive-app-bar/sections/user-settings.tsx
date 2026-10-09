import { LogOut, UserRound } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { type Session } from 'next-auth'
import { signOut } from 'next-auth/react'
import { Menu, type MenuItem } from '@/components/common/menu'

function Avatar({ user }: Readonly<{ user: Session['user'] }>) {
  if (user?.image) {
    return (
      <Image
        src={user.image}
        alt=''
        width={36}
        height={36}
        className='size-9 rounded-full'
      />
    )
  }

  const initial = user?.name?.trim().charAt(0).toUpperCase()
  return (
    <span className='grid size-9 place-items-center rounded-full bg-slate-700 text-sm font-semibold text-slate-100'>
      {initial || <UserRound className='size-5' />}
    </span>
  )
}

export default function UserSettings({
  user,
}: Readonly<{ user: Session['user'] }>) {
  const router = useRouter()

  const items: MenuItem[] = [
    {
      key: 'account',
      label: 'My account',
      icon: UserRound,
      onSelect: () => router.push('/account'),
    },
    {
      key: 'logout',
      label: 'Log out',
      icon: LogOut,
      onSelect: () => signOut({ callbackUrl: '/' }),
    },
  ]

  return (
    <Menu
      label='Account'
      trigger={<Avatar user={user} />}
      items={items}
      header={
        user?.name && (
          <>
            <p className='truncate text-sm font-medium text-slate-100'>
              {user.name}
            </p>
            {user.email && (
              <p className='truncate text-xs text-slate-400'>{user.email}</p>
            )}
          </>
        )
      }
    />
  )
}
