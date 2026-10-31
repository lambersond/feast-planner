import { BookmarkPlus, ExternalLink, Puzzle } from 'lucide-react'
import Link from 'next/link'
import { buttonStyles } from '@/components/common'
import { useChromeExtensionUrl, useExtensionCheck } from '@/hooks/use-extension'

/** How someone's browser can read a recipe page Feast Planner couldn't. */
export type BrowserWay =
  /** With the extension, which is installed. */
  | { kind: 'extension' }
  /** With the extension, once it's added from its store page, or the bookmark. */
  | { kind: 'add-extension'; storeUrl: string }
  /** With the bookmark, as on phones and in browsers that can't add it. */
  | { kind: 'bookmark' }

/**
 * The way this browser can read a page itself. Until the extension has had a
 * moment to answer it's the bookmark, which works anywhere, rather than
 * offering to add an extension that may be installed.
 */
export function useBrowserWay(): BrowserWay {
  const installed = useExtensionCheck()
  const storeUrl = useChromeExtensionUrl()

  if (installed) return { kind: 'extension' }
  if (storeUrl && installed === false) {
    return { kind: 'add-extension', storeUrl }
  }
  return { kind: 'bookmark' }
}

/** What the link field says while a slow page is still being read. */
export function stillReadingHint(way: BrowserWay) {
  const ways =
    way.kind === 'bookmark'
      ? 'the Save to Feast Planner bookmark'
      : 'the Feast Planner extension or the Save to Feast Planner bookmark'
  return `Still reading. If this site is slow, ${ways} can read it straight from your browser.`
}

// As tall as a comfortable tap, like the warning's other actions
export const HINT_ACTION = buttonStyles({
  variant: 'secondary',
  size: 'sm',
  className: 'min-h-11',
})

const HINTS: Record<BrowserWay['kind'], string[]> = {
  extension: [
    'Your browser can still read it: open the recipe and click Feast Planner in your toolbar.',
  ],
  'add-extension': [
    'The Feast Planner extension can read it straight from your browser.',
    'Or use Save to Feast Planner in your bookmarks.',
  ],
  bookmark: [
    'Your browser can still send the recipe to Feast Planner, with Save to Feast Planner in your bookmarks.',
  ],
}

/** How the browser can read the page, under why Feast Planner couldn't. */
export function BrowserHintText({ way }: Readonly<{ way: BrowserWay }>) {
  return HINTS[way.kind].map(hint => <p key={hint}>{hint}</p>)
}

type BrowserHintLinksProps = {
  way: BrowserWay
  /** The recipe page Feast Planner couldn't read, to open in a new tab. */
  link: string
  /** Called when a link here goes to another page, so a modal can close. */
  onLeave?: () => void
}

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
