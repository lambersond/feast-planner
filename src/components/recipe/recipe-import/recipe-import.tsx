import { type ClipboardEvent, type FormEvent, useState } from 'react'
import LinkOutlined from '@mui/icons-material/LinkOutlined'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import InputAdornment from '@mui/material/InputAdornment'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import type { ImportedRecipe, RecipeImportProps } from './types'

const LINK = /^https?:\/\/\S+$/i

/** Step one of adding a recipe: paste a link and read the recipe from it. */
export function RecipeImport({ onImported, onManual }: RecipeImportProps) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string>()
  const [importing, setImporting] = useState(false)

  const runImport = async (link: string) => {
    const value = link.trim()
    if (!value || importing) return

    setImporting(true)
    setError(undefined)
    try {
      const response = await fetch('/api/recipe/import', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: value }),
      })
      const body = await response.json().catch(() => ({}))
      if (response.ok) {
        onImported(body as ImportedRecipe)
      } else {
        setError(body.message ?? "That link couldn't be imported.")
      }
    } catch {
      setError("Feast Picker couldn't be reached. Check your connection.")
    } finally {
      setImporting(false)
    }
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    runImport(url)
  }

  // Pasting a whole link starts the import right away
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text').trim()
    if (!LINK.test(pasted)) return
    event.preventDefault()
    setUrl(pasted)
    runImport(pasted)
  }

  return (
    <form onSubmit={onSubmit} className='flex flex-col gap-4' noValidate>
      <Typography color='textSecondary'>
        Paste a link to a recipe from a blog, Pinterest or any recipe site.
        Feast Picker reads the ingredients, steps and photo so you can check
        them before saving.
      </Typography>
      <TextField
        autoFocus
        fullWidth
        label='Recipe link'
        placeholder='https://'
        type='url'
        value={url}
        disabled={importing}
        onChange={event => setUrl(event.target.value)}
        onPaste={onPaste}
        slotProps={{
          htmlInput: { inputMode: 'url' },
          input: {
            startAdornment: (
              <InputAdornment position='start'>
                <LinkOutlined />
              </InputAdornment>
            ),
          },
        }}
      />
      {error && (
        <Alert
          severity='warning'
          action={
            <Button color='inherit' size='small' onClick={() => onManual(url)}>
              Fill it in manually
            </Button>
          }
        >
          {error}
        </Alert>
      )}
      <Button
        type='submit'
        variant='contained'
        size='large'
        loading={importing}
        loadingPosition='start'
        disabled={!url.trim()}
      >
        {importing ? 'Reading recipe…' : 'Import recipe'}
      </Button>
    </form>
  )
}
