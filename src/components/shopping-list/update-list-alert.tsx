import { RefreshCw } from 'lucide-react'
import { Alert, Button } from '@/components/common'
import type { UpdateListAlertProps } from './types'

// Why the list could do with being made again from the plan, and a way to
export function UpdateListAlert({
  making,
  onUpdate,
  children,
}: Readonly<UpdateListAlertProps>) {
  return (
    <Alert
      tone='info'
      action={
        <Button
          variant='secondary'
          size='sm'
          icon={RefreshCw}
          loading={making}
          onClick={onUpdate}
        >
          Update list
        </Button>
      }
    >
      {children}
    </Alert>
  )
}
