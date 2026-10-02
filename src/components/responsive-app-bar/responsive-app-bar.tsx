import AppBar from '@mui/material/AppBar'
import Image from 'next/image'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import Actions from './sections/actions'
import Navigation from './sections/navigation'
import Search from './sections/search'
import UserSettings from './sections/user-settings'

const classes = [
  'top-0',
  'w-full',
  'px-1 sm:px-2 md:px-3',
  'items-center',
  'bg-slate-950',
  'h-12 sm:h-14 md:h-16',
  'max-h-12 sm:max-h-14 md:max-h-16',
  'shadow-xl',
  'z-1000',
].join(' ')

export function ResponsiveAppBar() {
  const { data, status } = useSession()
  const isAuthenticated = status === 'authenticated'

  return (
    <AppBar position='fixed' className={classes}>
      <div className='flex flex-row items-center basis-full h-full w-full max-w-(--breakpoint-xl)'>
        <Link href='/' passHref>
          <Image
            src='/logo.png'
            alt='logo'
            width={56}
            height={56}
            className={`cursor-pointer ${isAuthenticated ? 'hidden' : 'block'} sm:block mr:2 sm:mr-3 md:mr-4`}
          />
        </Link>
        {isAuthenticated && (
          <>
            <Navigation />
            <Search />
            <Actions />
            <UserSettings user={data?.user} />
          </>
        )}
      </div>
    </AppBar>
  )
}
