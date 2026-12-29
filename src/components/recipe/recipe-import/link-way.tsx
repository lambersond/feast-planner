import { useId, useRef } from 'react'
import { AllWaysButton } from './all-ways-button'
import { LinkFailure } from './link-failure'
import { useArrivalFocus } from './use-arrival-focus'
import { useBrowserWay } from './use-browser-way'
import { stillReadingHint } from './utils'
import { Button, Form, Input } from '@/components/common'
import { TOUCH } from '@/constants'
import { useMediaQuery } from '@/hooks/use-media-query'
import type { LinkWayProps } from './types'

/**
 * A recipe read from a link to it, which starts as soon as one's pasted.
 * The field's line says so, and how the read is going. On a computer the
 * field takes the focus, ready to paste into; on a phone or tablet the
 * heading does, so no keyboard opens by itself. While the link is read, the
 * tiles wait.
 */
export function LinkWay({
  link,
  onManual,
  onLeave,
  onAllWays,
}: Readonly<LinkWayProps>) {
  const headingId = useId()
  const statusId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const touch = useMediaQuery(TOUCH)
  const browserWay = useBrowserWay()
  useArrivalFocus(() => (touch ? headingRef.current : link.inputRef.current))

  let status = 'It starts reading as soon as you paste.'
  if (link.importing) {
    status = link.slow
      ? stillReadingHint(browserWay)
      : 'Reading the page. This can take a few seconds.'
  }

  return (
    <div className='flex flex-col gap-3'>
      <AllWaysButton disabled={link.importing} onClick={onAllWays} />
      <section aria-labelledby={headingId} className='flex flex-col gap-4'>
        <h3
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className='text-xl font-bold outline-none'
        >
          Recipe link
        </h3>
        <Form onSubmit={link.onSubmit} noValidate>
          <div className='flex flex-col gap-4'>
            <div>
              <Input
                ref={link.inputRef}
                name='recipe-link'
                aria-labelledby={headingId}
                aria-describedby={statusId}
                placeholder='https://'
                type='url'
                inputMode='url'
                autoComplete='url'
                value={link.url}
                readOnly={link.importing}
                onChange={link.onChange}
                onPaste={link.onPaste}
                hideError
              />
              <p
                id={statusId}
                role='status'
                className='mt-1.5 text-sm text-text-secondary'
              >
                {status}
              </p>
            </div>
            {link.failure && (
              <LinkFailure
                ref={link.alertRef}
                failure={link.failure}
                way={browserWay}
                onManual={() => onManual(link.url)}
                onLeave={onLeave}
              />
            )}
            <Button
              type='submit'
              size='lg'
              loading={link.importing}
              disabled={!link.url.trim()}
              className='w-full'
            >
              {link.importing ? 'Reading recipe…' : 'Import recipe'}
            </Button>
          </div>
        </Form>
      </section>
    </div>
  )
}
