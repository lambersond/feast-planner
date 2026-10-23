import Link from 'next/link'

export function Copyright() {
  return (
    <p className='text-center text-sm text-text-secondary'>
      {'Copyright © '}
      <Link href='/' className='underline-offset-2 hover:underline'>
        Feast Planner
      </Link>{' '}
      {new Date().getFullYear()}.
    </p>
  )
}
