import { Button } from '@/components/common/buttons/button'
import { SaveIcon } from '../../common/icons/save'
import { TextInput } from '../../common/inputs/text'
import { Label } from '../../common/label'
import type { FoodItemFormProps } from './types'
import type { UpsertFoodItem } from '@/types'
import type { FormEvent } from 'react'

export function FoodItemForm({ foodItem, onSubmit }: Readonly<FoodItemFormProps>) {
  const handleOnSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const body: UpsertFoodItem = Object.values(event.target)
      .filter(item => !!item.value)
      .reduce(
        (builder, cur) => ({
          ...builder,
          [cur.id]: cur.value,
        }),
        { id: foodItem?.id } as UpsertFoodItem,
      )

    const res = await fetch('/api/food-item', {
      credentials: 'include',
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        ...body,
      }),
    })

    if (res.ok) {
      onSubmit?.()
    }
  }

  return (
    <form
      onSubmit={handleOnSubmit}
      className='flex flex-col w-full p-2 md:p-6 md:rounded-lg bg-slate-700 gap-2 xs:min-w-full lg:min-w-lg'
    >
      <Label text='Title:' required>
        <TextInput
          type='form'
          inputProps={{ id: 'title', defaultValue: foodItem?.title, required: true }}
        />
      </Label>
      <Label text='Source URL:'>
        <TextInput
          type='form'
          inputProps={{ id: 'sourceUrl', defaultValue: foodItem?.sourceUrl ?? undefined }}
        />
      </Label>
      <Button type='submit' startIcon={<SaveIcon color='white' />}>
        save
      </Button>
    </form>
  )
}
