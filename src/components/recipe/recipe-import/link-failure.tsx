import { PencilLine } from 'lucide-react'
import { BrowserHintLinks } from './browser-hint-links'
import { BrowserHintText } from './browser-hint-text'
import { Alert, Button } from '@/components/common'
import type { LinkFailureProps } from './types'

/**
 * Why a link couldn't be imported, with ways on: the browser's, when it may
 * still get the page, and filling the recipe in by hand.
 */
export function LinkFailure({
  failure,
  way,
  onManual,
  onLeave,
}: Readonly<LinkFailureProps>) {
  return (
    <Alert
      tone='warning'
      action={
        <div className='flex flex-wrap gap-2'>
          {failure.browserLink && (
            <BrowserHintLinks
              way={way}
              link={failure.browserLink}
              onLeave={onLeave}
            />
          )}
          <Button
            variant='secondary'
            size='sm'
            icon={PencilLine}
            onClick={onManual}
            className='min-h-11'
          >
            Fill it in manually
          </Button>
        </div>
      }
    >
      <p>{failure.message}</p>
      {failure.browserLink && <BrowserHintText way={way} />}
    </Alert>
  )
}
