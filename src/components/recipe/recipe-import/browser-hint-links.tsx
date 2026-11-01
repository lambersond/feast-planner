import { BookmarkPlus, ExternalLink, Puzzle } from 'lucide-react'
import Link from 'next/link'
import { buttonStyles } from '@/components/common'
import type { BrowserHintLinksProps } from './types'

// As tall as a comfortable tap, like the warning's other actions
const HINT_ACTION = buttonStyles({
  variant: 'secondary',
  size: 'sm',
  className: 'min-h-11',
})

/** Links to read the page with the browser, among the warning's actions. */
export function BrowserHintLinks({
  way,
  link,
  onLeave,
}: Readonly<BrowserHintLinksProps>) {
  if (way.kind === 'extension') {
    // Only a web page's link: the extension can't read anything else
    if (!/^https?:\/\//i.test(link)) return
    return (
      <a
        href={link}
        target='_blank'
        rel='noopener noreferrer'
        className={HINT_ACTION}
      >
        <ExternalLink className='size-4' />
        Open the recipe
      </a>
    )
  }

  return (
    <>
      {way.kind === 'add-extension' && (
        <a
          href={way.storeUrl}
          target='_blank'
          rel='noopener noreferrer'
          className={HINT_ACTION}
        >
          <Puzzle className='size-4' />
          Add to Chrome
        </a>
      )}
      <Link href='/save' onClick={onLeave} className={HINT_ACTION}>
        <BookmarkPlus className='size-4' />
        Save it from your browser
      </Link>
    </>
  )
}
