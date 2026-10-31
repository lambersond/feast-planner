import {
  type ClipboardEvent,
  type FormEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { PencilLine } from 'lucide-react'
import {
  BrowserHintLinks,
  BrowserHintText,
  stillReadingHint,
  useBrowserWay,
} from './browser-hint'
import { PhotoImport } from './photo-import'
import { Alert, Button, Form, Input } from '@/components/common'
import { useMediaQuery } from '@/hooks/use-media-query'
import { findLink } from '@/utils/find-link'
import type { ImportedRecipe, RecipeImportProps } from './types'

// Phones and tablets, which have a camera to take the recipe's photo with
const TOUCH = '(pointer: coarse)'

// How long a page is read before saying the browser can read a slow one
const SLOW_MS = 8000

// When the hosting platform cut a slow import off, it answers 504 with a
// page of its own rather than Feast Planner's JSON. Any other answer that
// isn't JSON is a failure of Feast Planner's own, which a browser's page
// would meet too.
const GATEWAY_TIMEOUT = 504
const TOO_SLOW = 'The page took too long to read. Try again in a moment.'
const NOT_IMPORTED = "That link couldn't be imported."

type Failure = {
  message: string
  /**
   * The link that couldn't be read, when the person's browser may still get
   * its page, as when the site was slow or turned Feast Planner away.
   */
  browserLink?: string
}

// The import's answer, or undefined when it isn't JSON
async function bodyOf(response: Response) {
  try {
    return (await response.json()) as Record<string, unknown>
  } catch {
    return
  }
}

function Or() {
  return (
    <div
      aria-hidden
      className='flex items-center gap-3 text-sm text-text-tertiary'
    >
      <span className='h-px flex-1 bg-border-light' />
      or
      <span className='h-px flex-1 bg-border-light' />
    </div>
  )
}

/**
 * Step one of adding a recipe: paste a link and read the recipe from it,
 * read it from photos, or write it in. On a phone or tablet the photos come
 * first, and the link field waits to be tapped rather than opening the
 * keyboard over them. Writing it in comes last either way.
 */
export function RecipeImport({
  onImported,
  onManual,
  onLeave,
}: RecipeImportProps) {
  const [url, setUrl] = useState('')
  const [failure, setFailure] = useState<Failure>()
  const [importing, setImporting] = useState(false)
  // Still importing after a while, as with a slow site
  const [slow, setSlow] = useState(false)
  // Photos being read, so the link waits
  const [readingPhotos, setReadingPhotos] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const touch = useMediaQuery(TOUCH)
  const way = useBrowserWay()
  const writeHeadingId = useId()

  useEffect(() => {
    if (!importing) return
    const timer = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [importing])

  const fail = (message: string, browserLink?: string) => {
    setFailure({ message, browserLink })
    inputRef.current?.focus()
  }

  const runImport = async (text: string) => {
    if (importing) return

    const link = findLink(text)
    if (!link) {
      fail(
        'That doesn’t look like a link. Copy the address of the recipe page.',
      )
      return
    }

    setUrl(link)
    setImporting(true)
    setSlow(false)
    setFailure(undefined)
    try {
      const response = await fetch('/api/recipe/import', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: link }),
      })
      const body = await bodyOf(response)
      setImporting(false)
      if (!body) {
        if (response.status === GATEWAY_TIMEOUT) fail(TOO_SLOW, link)
        else fail(NOT_IMPORTED)
      } else if (response.ok) {
        onImported(body as ImportedRecipe)
      } else {
        // An older server only said when the site turned the import away
        const browserMayReach =
          typeof body.browserMayReach === 'boolean'
            ? body.browserMayReach
            : body.error === 'REFUSED'
        fail(
          typeof body.message === 'string' ? body.message : NOT_IMPORTED,
          browserMayReach ? link : undefined,
        )
      }
    } catch {
      setImporting(false)
      fail("Feast Planner couldn't be reached. Check your connection.")
    }
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    runImport(url)
  }

  // Pasting a link, or a share message with one in it, starts the import
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text')
    if (!findLink(pasted)) return
    event.preventDefault()
    runImport(pasted)
  }

  let importHint: string | undefined
  if (importing) {
    importHint = slow
      ? stillReadingHint(way)
      : 'Reading the page. This can take a few seconds.'
  }

  // Keyed so they move rather than start again if the screen changes, such as
  // a tablet's keyboard being attached while photos are picked
  const fromLink = (
    <Form key='link' onSubmit={onSubmit} noValidate>
      <div className='flex flex-col gap-4'>
        <p className='text-sm text-text-secondary'>
          Paste a link to a recipe from a blog, Pinterest or any recipe site.
          Feast Planner reads the ingredients, steps and photo so you can check
          them before saving.
        </p>
        <Input
          ref={inputRef}
          autoFocus={!touch}
          name='recipe-link'
          label='Recipe link'
          placeholder='https://'
          type='url'
          inputMode='url'
          autoComplete='url'
          value={url}
          readOnly={importing}
          onChange={event => setUrl(event.target.value)}
          onPaste={onPaste}
          hideError
          hint={importHint}
        />
        {failure && (
          <Alert
            tone='warning'
            action={
              <div className='flex flex-wrap gap-2'>
                {failure.browserLink && (
                  <BrowserHintLinks
                    way={way}
                    link={failure.browserLink}
                    onLeave={onLeave}
                  />
                )}
                <Button
                  variant='secondary'
                  size='sm'
                  icon={PencilLine}
                  onClick={() => onManual(url)}
                  className='min-h-11'
                >
                  Fill it in manually
                </Button>
              </div>
            }
          >
            <p>{failure.message}</p>
            {failure.browserLink && <BrowserHintText way={way} />}
          </Alert>
        )}
        <Button
          type='submit'
          size='lg'
          loading={importing}
          disabled={!url.trim() || readingPhotos}
          className='w-full'
        >
          {importing ? 'Reading recipe…' : 'Import recipe'}
        </Button>
      </div>
    </Form>
  )

  const fromPhotos = (
    <PhotoImport
      key='photos'
      onImported={onImported}
      onManual={() => onManual('')}
      disabled={importing}
      onReading={setReadingPhotos}
    />
  )

  // With the link typed so far as its source. Not while a link or photos
  // are read, which would replace what's written when they're done.
  const fromScratch = (
    <section
      key='write'
      aria-labelledby={writeHeadingId}
      className='flex flex-col gap-3'
    >
      <div>
        <h3 id={writeHeadingId} className='font-semibold'>
          Write it yourself
        </h3>
        <p className='text-sm text-text-secondary'>
          Type in a recipe from a card, a book or memory.
        </p>
      </div>
      <Button
        variant='secondary'
        icon={PencilLine}
        disabled={importing || readingPhotos}
        onClick={() => onManual(url)}
        className='self-start'
      >
        Write a recipe
      </Button>
    </section>
  )

  // In this order in the page, not only on screen, so it's read and tabbed
  // through in the order it's seen
  return (
    <div className='flex flex-col gap-6'>
      {touch ? fromPhotos : fromLink}
      <Or />
      {touch ? fromLink : fromPhotos}
      <Or />
      {fromScratch}
    </div>
  )
}
