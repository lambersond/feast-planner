import {
  type ClipboardEvent,
  type FormEvent,
  useId,
  useRef,
  useState,
} from 'react'
import { BookmarkPlus, PencilLine } from 'lucide-react'
import Link from 'next/link'
import { PhotoImport } from './photo-import'
import { Alert, Button, buttonStyles, Form, Input } from '@/components/common'
import { useMediaQuery } from '@/hooks/use-media-query'
import { findLink } from '@/utils/find-link'
import type { ImportedRecipe, RecipeImportProps } from './types'

// Phones and tablets, which have a camera to take the recipe's photo with
const TOUCH = '(pointer: coarse)'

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
  const [error, setError] = useState<string>()
  // The site turned Feast Planner away, but would show the page to a browser
  const [refused, setRefused] = useState(false)
  const [importing, setImporting] = useState(false)
  // Photos being read, so the link waits
  const [readingPhotos, setReadingPhotos] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const touch = useMediaQuery(TOUCH)
  const writeHeadingId = useId()

  const fail = (message: string, isRefusal = false) => {
    setError(message)
    setRefused(isRefusal)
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
    setError(undefined)
    try {
      const response = await fetch('/api/recipe/import', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: link }),
      })
      const body = await response.json().catch(() => ({}))
      setImporting(false)
      if (response.ok) {
        onImported(body as ImportedRecipe)
      } else {
        fail(
          body.message ?? "That link couldn't be imported.",
          body.error === 'REFUSED',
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
          hint={
            importing
              ? 'Reading the page. This can take a few seconds.'
              : undefined
          }
        />
        {error && (
          <Alert
            tone='warning'
            action={
              <div className='flex flex-wrap gap-2'>
                {refused && (
                  <Link
                    href='/save'
                    onClick={onLeave}
                    className={buttonStyles({
                      variant: 'secondary',
                      size: 'sm',
                    })}
                  >
                    <BookmarkPlus className='size-4' />
                    Save it from your browser
                  </Link>
                )}
                <Button
                  variant='secondary'
                  size='sm'
                  icon={PencilLine}
                  onClick={() => onManual(url)}
                >
                  Fill it in manually
                </Button>
              </div>
            }
          >
            <p>{error}</p>
            {refused && (
              <p>
                Your browser can still send the recipe to Feast Planner, with
                Save to Feast Planner in your bookmarks.
              </p>
            )}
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
