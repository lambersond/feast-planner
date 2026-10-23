import { type MouseEvent, useEffect, useRef } from 'react'
import { BookmarkPlus } from 'lucide-react'
import { buttonStyles } from '@/components/common'
import { bookmarkletFor } from '@/utils/bookmarklet'
import type { BookmarkletLinkProps } from './types'

/**
 * The Save to Feast Planner bookmarklet, to drag to the bookmarks bar. Its
 * text is the bookmark's name.
 */
export function BookmarkletLink({ onClick }: Readonly<BookmarkletLinkProps>) {
  const link = useRef<HTMLAnchorElement>(null)

  // React won't render javascript: links, so it's set on the element
  useEffect(() => {
    link.current?.setAttribute(
      'href',
      bookmarkletFor(globalThis.location.origin),
    )
  }, [])

  // Clicked here, it would only save this page
  const onLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    onClick?.()
  }

  return (
    <a
      ref={link}
      draggable
      onClick={onLinkClick}
      className={buttonStyles({ size: 'lg', className: 'cursor-grab' })}
    >
      <BookmarkPlus className='size-5' />
      Save to Feast Planner
    </a>
  )
}
