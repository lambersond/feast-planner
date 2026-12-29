import { Save } from 'lucide-react'
import { Alert, Button } from '@/components/common'
import type { FormFooterProps } from './types'

/**
 * The form's Save bar, below what scrolls, so it's always in view: why the
 * recipe wasn't saved, whichever tab is shown, then Cancel or Start over,
 * and Save recipe.
 */
export function FormFooter({
  saveError,
  onCancel,
  cancelLabel,
  saving,
  preparing,
}: Readonly<FormFooterProps>) {
  return (
    <div className='flex shrink-0 flex-col gap-3 border-t border-border-light px-3 py-3'>
      {saveError && <Alert tone='error'>{saveError}</Alert>}
      <div className='flex flex-wrap items-center justify-end gap-2'>
        {onCancel && (
          <Button variant='secondary' onClick={onCancel}>
            {cancelLabel}
          </Button>
        )}
        <Button type='submit' icon={Save} loading={saving} disabled={preparing}>
          Save recipe
        </Button>
      </div>
    </div>
  )
}
