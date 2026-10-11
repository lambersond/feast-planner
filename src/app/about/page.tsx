import Link from 'next/link'
import { buttonStyles } from '@/components/common/button'
import { Copyright } from '@/components/copyright'

export default function About() {
  return (
    <div className='flex flex-col items-center gap-8 py-16'>
      <Link href='/' className={buttonStyles({ size: 'lg' })}>
        Go to the home page
      </Link>
      <Copyright />
      <Link
        href='/privacy'
        className='text-sm text-text-secondary underline-offset-2 hover:underline'
      >
        Privacy policy
      </Link>
    </div>
  )
}
