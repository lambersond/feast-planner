import { Share } from 'lucide-react'
import type { ReactNode } from 'react'

/**
 * How to add Feast Planner to an iPhone's or iPad's Home Screen from
 * Safari, with what to do after, when there's more.
 */
export function HomeScreenSteps({ then }: Readonly<{ then?: ReactNode }>) {
  return (
    <ol className='flex list-decimal flex-col gap-1 pl-5'>
      <li>
        Tap Share{' '}
        <Share
          aria-hidden
          className='inline size-4 align-text-bottom text-text-primary'
        />{' '}
        in Safari.
      </li>
      <li>Tap Add to Home Screen.</li>
      {then && <li>{then}</li>}
    </ol>
  )
}
