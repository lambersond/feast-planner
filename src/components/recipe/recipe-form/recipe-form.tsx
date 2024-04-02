import assert from 'assert'
import { useRef, type FormEvent } from 'react'
import Save from '@mui/icons-material/Save'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import { useDataApis } from '@/hooks/use-recipes'
import type { RecipeFormProps } from './types'

export function RecipeForm({ recipe, onSubmit }: Readonly<RecipeFormProps>) {
  const title = useRef<HTMLInputElement>(null)
  const sourceUrl = useRef<HTMLInputElement>(null)
  const { addRecipe } = useDataApis()

  const handleOnSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const res = await fetch('/api/recipe', {
      credentials: 'include',
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        ...recipe,
        title: title.current?.value,
        sourceUrl: sourceUrl.current?.value,
      }),
    })

    assert(res.ok, 'Failed to save recipe')

    const addedRecipe = await res.json()
    addRecipe(addedRecipe)
    onSubmit?.()
  }

  return (
    <form onSubmit={handleOnSubmit} className='flex flex-col w-full gap-4'>
      <TextField
        label='Title'
        placeholder='Enter title..'
        defaultValue={recipe?.title}
        inputRef={title}
        required
      />
      <TextField
        label='Source URL'
        placeholder='Enter source URL..'
        defaultValue={recipe?.sourceUrl}
        inputRef={sourceUrl}
      />
      <Button
        type='submit'
        variant='contained'
        color='primary'
        size='large'
        startIcon={<Save />}
        className='mt-4'
      >
        Save
      </Button>
    </form>
  )
}
