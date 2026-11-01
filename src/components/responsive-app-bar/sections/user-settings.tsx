import { AccountMenu } from './account-menu'
import { Avatar } from './avatar'
import { Popover } from '@/components/common'
import type { Session } from 'next-auth'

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
