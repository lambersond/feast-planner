import { Fragment } from 'react'
import Add from '@mui/icons-material/Add'
import Close from '@mui/icons-material/Close'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { useFieldArray } from 'react-hook-form'
import { FormTextField } from './form-text-field'
import type { RecipeControl } from '../types'

export function IngredientsField({
  control,
}: Readonly<{ control: RecipeControl }>) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'ingredients',
  })

  return (
    <section className='flex flex-col gap-2' aria-label='Ingredients'>
      <Typography variant='h6' component='h3'>
        Ingredients
      </Typography>
      {fields.length === 0 && (
        <Typography variant='body2' color='textSecondary'>
          No ingredients yet.
        </Typography>
      )}
      {fields.map((field, index) => (
        <Fragment key={field.id}>
          {field.section && field.section !== fields[index - 1]?.section && (
            <Typography variant='overline' className='mt-2'>
              {field.section}
            </Typography>
          )}
          <div className='flex gap-2 items-start'>
            <FormTextField
              control={control}
              name={`ingredients.${index}.quantity`}
              label='Amount'
              size='small'
              className='w-32 shrink-0'
            />
            <FormTextField
              control={control}
              name={`ingredients.${index}.name`}
              label='Ingredient'
              size='small'
              fullWidth
            />
            <IconButton
              aria-label={`Remove ingredient ${index + 1}`}
              onClick={() => remove(index)}
            >
              <Close fontSize='small' />
            </IconButton>
          </div>
        </Fragment>
      ))}
      <Button
        startIcon={<Add />}
        className='self-start'
        onClick={() =>
          append({ quantity: '', name: '', section: fields.at(-1)?.section })
        }
      >
        Add ingredient
      </Button>
    </section>
  )
}
