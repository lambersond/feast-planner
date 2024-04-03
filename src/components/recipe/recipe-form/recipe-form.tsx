import assert from 'assert'
import { useRef, type FormEvent, useState, type ChangeEvent } from 'react'
import Save from '@mui/icons-material/Save'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Image from 'next/image'
import { useDataApis } from '@/hooks/use-recipes'
import { fetchOpenGraph } from '@/utils/fetch-open-graph'
import type { RecipeFormProps } from './types'

// TODO: fix inefficiency w/ looking up image twice. Once here and once on the api

const isValidUrl = (urlString: string) => {
  const urlPattern = new RegExp(
    '^(https?:\\/\\/)?' + // validate protocol
      '((([a-z\\d]([a-z\\d-]*[a-z\\d])*)\\.)+[a-z]{2,}|' + // validate domain name
      '((\\d{1,3}\\.){3}\\d{1,3}))' + // validate OR ip (v4) address
      '(\\:\\d+)?(\\/[-a-z\\d%_.~+]*)*' + // validate port and path
      '(\\?[;&a-z\\d%_.~+=-]*)?' + // validate query string
      '(\\#[-a-z\\d_]*)?$',
    'i',
  ) // validate fragment locator
  return !!urlPattern.test(urlString)
}

export function RecipeForm({ recipe, onSubmit }: Readonly<RecipeFormProps>) {
  const title = useRef<HTMLInputElement>(null)
  const sourceUrl = useRef<HTMLInputElement>(null)
  const { addRecipe } = useDataApis()
  const [imageData, setImageData] = useState<{ url?: string; height: number; width: number }>()
  const [titleValue, setTitleValue] = useState<string>(recipe?.title ?? '')
  const [, setDebouncedUrlCheck] = useState<NodeJS.Timeout>()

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

  const onChange = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!isValidUrl(event.target.value)) return

    const doFetch = async () => {
      try {
        const data = await fetchOpenGraph(event.target.value)
        if (data.title && !titleValue.length) setTitleValue(data.title)
        if (data.image)
          setImageData({
            url: data.image,
            height: data?.imageHeight ? +data.imageHeight : 200,
            width: data?.imageWidth ? +data.imageWidth : 200,
          })
      } catch (error) {
        console.error('nope')
      }
    }

    setDebouncedUrlCheck(prev => {
      if (prev) clearTimeout(prev)
      return setTimeout(doFetch, 500)
    })
  }

  return (
    <form onSubmit={handleOnSubmit} className='flex flex-col w-full gap-4'>
      <TextField
        label='Source URL'
        placeholder='Enter source URL..'
        defaultValue={recipe?.sourceUrl}
        inputRef={sourceUrl}
        onChange={onChange}
      />
      <TextField
        label='Title'
        placeholder='Enter title..'
        defaultValue={recipe?.title}
        inputRef={title}
        value={titleValue}
        onChange={e => setTitleValue(e.target.value)}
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
        startIcon={<Save />}
        className='mt-4'
      >
        Save
      </Button>
    </form>
  )
}
