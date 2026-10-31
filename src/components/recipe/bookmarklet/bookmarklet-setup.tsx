import { useId, useState } from 'react'
import { Check, Copy, Puzzle } from 'lucide-react'
import Link from 'next/link'
import { BookmarkletLink } from './bookmarklet-link'
import { Alert, Button, buttonStyles } from '@/components/common'
import {
  useChromeExtensionUrl,
  useExtensionInstalled,
} from '@/hooks/use-extension'
import { bookmarkletFor } from '@/utils/bookmarklet'
import type { BookmarkletSetupProps } from './types'

const STEPS = 'flex list-decimal flex-col gap-2 pl-5 text-text-secondary'

/**
 * How to add Save to Feast Planner to the browser's bookmarks, which saves
 * recipes from sites that turn Feast Planner away or are too slow for it.
 */
export function BookmarkletSetup({
  headingLevel = 2,
}: Readonly<BookmarkletSetupProps>) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2'
  const chromeId = useId()
  const computerId = useId()
  const phoneId = useId()
  const extensionUrl = useChromeExtensionUrl()
  const installed = useExtensionInstalled()
  const [clicked, setClicked] = useState(false)
  const [copied, setCopied] = useState<boolean>()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        bookmarkletFor(globalThis.location.origin),
      )
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className='flex flex-col gap-8'>
      <p className='text-text-secondary'>
        Some recipe sites turn Feast Planner away or are too slow for it, so
        their links can’t be imported. With Save to Feast Planner in your
        browser, it sends Feast Planner the recipe you’re looking at instead.
      </p>

      {(installed || extensionUrl) && (
        <section aria-labelledby={chromeId} className='flex flex-col gap-4'>
          <Heading id={chromeId} className='text-lg font-semibold'>
            In Chrome
          </Heading>
          {installed ? (
            <p className='text-text-secondary'>
              The Feast Planner extension is installed. Click its button in your
              toolbar on any recipe to add it, without leaving the page.
            </p>
          ) : (
            <>
              <p className='text-text-secondary'>
                Add the Feast Planner extension, then click its button in your
                toolbar on any recipe to add it. It works on sites that block
                bookmarks like the one below, too.
              </p>
              <div>
                <a
                  href={extensionUrl}
                  target='_blank'
                  rel='noreferrer'
                  className={buttonStyles({ size: 'lg' })}
                >
                  <Puzzle className='size-5' />
                  Add to Chrome
                </a>
              </div>
            </>
          )}
        </section>
      )}

      <section aria-labelledby={computerId} className='flex flex-col gap-4'>
        <Heading id={computerId} className='text-lg font-semibold'>
          On a computer
        </Heading>
        <ol className={STEPS}>
          <li>
            Drag this button to your bookmarks bar. If you can’t see the bar,
            press Ctrl+Shift+B, or ⌘+Shift+B on a Mac.
          </li>
          <li>
            Open a recipe on any site, then click Save to Feast Planner in your
            bookmarks bar.
          </li>
          <li>Check the recipe in the tab that opens, and save it.</li>
        </ol>
        <div>
          <BookmarkletLink onClick={() => setClicked(true)} />
        </div>
        {clicked && (
          <Alert tone='info'>
            Drag the button to your bookmarks bar rather than clicking it here.
            Then click it there when you’re looking at a recipe.
          </Alert>
        )}
      </section>

      <section aria-labelledby={phoneId} className='flex flex-col gap-4'>
        <Heading id={phoneId} className='text-lg font-semibold'>
          On a phone or tablet
        </Heading>
        <ol className={STEPS}>
          <li>Copy the bookmark with the button below.</li>
          <li>
            Bookmark this page, then edit the bookmark: name it Save to Feast
            Planner and replace its address with what you copied.
          </li>
          <li>
            On a recipe, open your bookmarks and tap Save to Feast Planner. In
            Chrome on Android, type Save to Feast Planner in the address bar and
            tap the bookmark instead.
          </li>
        </ol>
        <div>
          <Button
            variant='secondary'
            icon={copied ? Check : Copy}
            onClick={copy}
          >
            {copied ? 'Copied' : 'Copy bookmark'}
          </Button>
        </div>
        {copied && (
          <Alert tone='success'>
            Copied. Now bookmark this page and paste it in as the bookmark’s
            address.
          </Alert>
        )}
        {copied === false && (
          <Alert tone='error'>
            Your browser didn’t let Feast Planner copy it. Try again.
          </Alert>
        )}
      </section>

      <p className='text-sm text-text-secondary'>
        If nothing happens when you use it, that site doesn’t allow bookmarks
        like this one. Add the recipe by hand instead.
      </p>
      <p className='text-sm text-text-secondary'>
        The extension and the bookmark read a page only when you click them.{' '}
        <Link
          href='/privacy#extension'
          className='text-primary underline-offset-2 hover:underline'
        >
          See what they read
        </Link>
      </p>
    </div>
  )
}
