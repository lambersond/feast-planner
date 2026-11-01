import { useState } from 'react'
import { LinkFailure } from './link-failure'
import { PhotoImport } from './photo-import'
import { useBrowserWay } from './use-browser-way'
import { useLinkImport } from './use-link-import'
import { stillReadingHint } from './utils'
import { WriteYourself } from './write-yourself'
import { Button, Form, Input } from '@/components/common'
import { useMediaQuery } from '@/hooks/use-media-query'
import type { RecipeImportProps } from './types'

// Phones and tablets, which have a camera to take the recipe's photo with
const TOUCH = '(pointer: coarse)'

function Or() {
  return (
    <div
      aria-hidden
      className='flex items-center gap-3 text-sm text-text-tertiary'
    >
      <span className='h-px flex-1 bg-border-light' />
      {'or'}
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
}: Readonly<RecipeImportProps>) {
  const { url, setUrl, failure, importing, slow, inputRef, onSubmit, onPaste } =
    useLinkImport(onImported)
  // Photos being read, so the link waits
  const [readingPhotos, setReadingPhotos] = useState(false)
  const touch = useMediaQuery(TOUCH)
  const way = useBrowserWay()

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
          <LinkFailure
            failure={failure}
            way={way}
            onManual={() => onManual(url)}
            onLeave={onLeave}
          />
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
    <WriteYourself
      key='write'
      disabled={importing || readingPhotos}
      onWrite={() => onManual(url)}
    />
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
