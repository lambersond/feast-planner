import assert from 'node:assert'
import { useRef, type FormEvent, useState, type ChangeEvent } from 'react'
import Save from '@mui/icons-material/Save'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Image from 'next/image'
import { useDataApis } from '@/hooks/use-recipes'
import { fetchOpenGraph } from '@/utils/fetch-open-graph'
import { isValidUrl } from '@/utils/is-valid-url'
import type { RecipeFormProps } from './types'

// TODO: fix inefficiency w/ looking up image twice. Once here and once on the api

export function RecipeForm({ recipe, onSubmit }: Readonly<RecipeFormProps>) {
  const { addRecipe } = useDataApis()

  const sourceUrl = useRef<HTMLInputElement>(null)
  const checkSourceUrl = useRef<NodeJS.Timeout>(undefined)

  const [imageData, setImageData] = useState<{
    url?: string
    height: number
    width: number
  }>()
  const [title, setTitle] = useState<string>(recipe?.title ?? '')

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
        title,
        sourceUrl: sourceUrl.current?.value,
        imageUrl: sourceUrl.current?.value ? imageData?.url : '',
      }),
    })

    assert.ok(res.ok, 'Failed to save recipe')

    const addedRecipe = await res.json()
    if (!recipe?.id) addRecipe(addedRecipe)
    onSubmit?.()
  }

  const onChangeUrl = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!isValidUrl(event.target.value)) return

    const doFetch = async () => {
      try {
        const data = await fetchOpenGraph(event.target.value)
        if (data.title && title.length === 0) setTitle(data.title)
        if (data.image)
          setImageData({
            url: data.image,
            height: data?.imageHeight ? +data.imageHeight : 200,
            width: data?.imageWidth ? +data.imageWidth : 200,
          })
      } catch {
        console.error('nope')
      }
    }

    clearTimeout(checkSourceUrl.current)
    checkSourceUrl.current = setTimeout(doFetch, 500)
  }

  const onChangeTitle = (event: ChangeEvent<HTMLInputElement>) => {
    setTitle(event.target.value)
  }

  return (
    <form onSubmit={handleOnSubmit} className='flex flex-col w-full gap-4'>
      <TextField
        label='Source URL'
        placeholder='Enter source URL..'
        defaultValue={recipe?.sourceUrl}
        inputRef={sourceUrl}
        onChange={onChangeUrl}
      />
      <TextField
        label='Title'
        placeholder='Enter title..'
        defaultValue={recipe?.title}
        value={title}
        onChange={onChangeTitle}
        required
      />
      {!!imageData?.url && (
        <Image
          className='max-w-full max-h-96 object-cover'
          src={imageData.url}
          alt='Recipe Image'
          height={imageData.height}
          width={imageData.width}
        />
      )}
      <Button
        type='submit'
        variant='contained'
        color='primary'
        size='large'
        fullWidth
        startIcon={<Save />}
      >
        Save
      </Button>
    </form>
  )
}
