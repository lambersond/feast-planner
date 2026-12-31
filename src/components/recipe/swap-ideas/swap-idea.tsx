import { ideaDetail, ideaName } from './utils'
import type { SwapIdeaProps } from './types'

/**
 * One swap idea in a list: its name, with the line it's for when that's
 * named, what makes it healthier and how much to use, when it says, and
 * what can be done with it.
 */
export function SwapIdea({
  idea,
  lineName,
  children,
}: Readonly<SwapIdeaProps>) {
  const detail = ideaDetail(idea)

  return (
    <li className='flex flex-col items-start gap-1.5 py-3'>
      <p className='font-semibold text-text-primary'>
        {ideaName(idea, lineName)}
      </p>
      {detail && <p className='text-sm text-text-secondary'>{detail}</p>}
      {children}
    </li>
  )
}
