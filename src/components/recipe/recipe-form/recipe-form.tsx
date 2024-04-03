import assert from 'assert'
import { useRef, type FormEvent, useState, type ChangeEvent } from 'react'
import Delete from '@mui/icons-material/Delete'
import Save from '@mui/icons-material/Save'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Image from 'next/image'
import { ComponentOrNull } from '@/components/common/component-or-null'
import { ConfirmationModal } from '@/components/modals/confirmation-modal'
import { useDataApis } from '@/hooks/use-recipes'
import { fetchOpenGraph } from '@/utils/fetch-open-graph'
import { isValidUrl } from '@/utils/is-valid-url'
import type { RecipeFormProps } from './types'

// TODO: fix inefficiency w/ looking up image twice. Once here and once on the api

export function RecipeForm({ recipe, onSubmit, onClose }: Readonly<RecipeFormProps>) {
  const title = useRef<HTMLInputElement>(null)
  const sourceUrl = useRef<HTMLInputElement>(null)
  const checkSourceUrl = useRef<NodeJS.Timeout>()
  const { addRecipe, deleteRecipe } = useDataApis()
  const [imageData, setImageData] = useState<{ url?: string; height: number; width: number }>()
  const [titleValue, setTitleValue] = useState<string>(recipe?.title ?? '')
  const [openConfirmation, setOpenConfirmation] = useState(false)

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

  const handleOnDelete = async () => {
    if (!recipe?.id) return
    const res = await fetch('/api/recipe/' + recipe.id, {
      credentials: 'include',
      method: 'DELETE',
      headers: {
        'content-type': 'application/json',
      },
    })
    assert(res.ok, 'Failed to delete recipe')

    deleteRecipe(recipe.id)
    onClose?.()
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

    clearTimeout(checkSourceUrl.current)
    checkSourceUrl.current = setTimeout(doFetch, 500)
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
      <div className='flex gap-4 mt-4 justify-between'>
        <ComponentOrNull condition={!!recipe?.id}>
          <Button
            type='button'
            variant='outlined'
            color='error'
            size='large'
            onClick={openConfirmation ? undefined : () => setOpenConfirmation(true)}
            startIcon={<Delete />}
          >
            Delete
          </Button>
        </ComponentOrNull>
        <Button
          type='submit'
          variant='contained'
          color='primary'
          size='large'
          startIcon={<Save />}
          className={recipe?.id ? 'w-1/2' : 'w-full'}
        >
          Save
        </Button>
      </div>
      <ConfirmationModal
        open={openConfirmation}
        onClose={() => setOpenConfirmation(false)}
        onConfirm={handleOnDelete}
      />
    </form>
  )
}
