import { type ClipboardEvent, type FormEvent, useRef, useState } from 'react'
import { Link, PencilLine } from 'lucide-react'
import { Alert } from '@/components/common/alert'
import { Button } from '@/components/common/button'
import { TextField } from '@/components/common/text-field'
import { findLink } from '@/utils/find-link'
import type { ImportedRecipe, RecipeImportProps } from './types'

/** Step one of adding a recipe: paste a link and read the recipe from it. */
export function RecipeImport({ onImported, onManual }: RecipeImportProps) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string>()
  const [importing, setImporting] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const fail = (message: string) => {
    setError(message)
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
        fail(body.message ?? "That link couldn't be imported.")
      }
    } catch {
      setImporting(false)
      fail("Feast Picker couldn't be reached. Check your connection.")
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

  return (
    <form onSubmit={onSubmit} className='flex flex-col gap-5' noValidate>
      <p className='text-sm text-slate-300'>
        Paste a link to a recipe from a blog, Pinterest or any recipe site.
        Feast Picker reads the ingredients, steps and photo so you can check
        them before saving.
      </p>
      <TextField
        ref={inputRef}
        autoFocus
        label='Recipe link'
        placeholder='https://'
        type='url'
        inputMode='url'
        autoComplete='url'
        icon={Link}
        value={url}
        readOnly={importing}
        onChange={event => setUrl(event.target.value)}
        onPaste={onPaste}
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
            <Button
              variant='secondary'
              size='sm'
              icon={PencilLine}
              onClick={() => onManual(url)}
            >
              Fill it in manually
            </Button>
          }
        >
          {error}
        </Alert>
      )}
      <Button
        type='submit'
        size='lg'
        loading={importing}
        disabled={!url.trim()}
        className='w-full'
      >
        {importing ? 'Reading recipe…' : 'Import recipe'}
      </Button>
    </form>
  )
}
