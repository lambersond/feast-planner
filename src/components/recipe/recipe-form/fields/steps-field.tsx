import { Fragment } from 'react'
import Add from '@mui/icons-material/Add'
import Close from '@mui/icons-material/Close'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { useFieldArray } from 'react-hook-form'
import { FormTextField } from './form-text-field'
import type { RecipeControl } from '../types'

export function StepsField({ control }: Readonly<{ control: RecipeControl }>) {
  const { fields, append, remove } = useFieldArray({ control, name: 'steps' })

  return (
    <section className='flex flex-col gap-2' aria-label='Steps'>
      <Typography variant='h6' component='h3'>
        Steps
      </Typography>
      {fields.length === 0 && (
        <Typography variant='body2' color='textSecondary'>
          No steps yet.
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
            <Typography className='w-6 shrink-0 pt-2 text-right' aria-hidden>
              {index + 1}.
            </Typography>
            <FormTextField
              control={control}
              name={`steps.${index}.text`}
              label={`Step ${index + 1}`}
              size='small'
              multiline
              minRows={2}
              fullWidth
            />
            <IconButton
              aria-label={`Remove step ${index + 1}`}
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
        onClick={() => append({ text: '', section: fields.at(-1)?.section })}
      >
        Add step
      </Button>
    </section>
  )
}
