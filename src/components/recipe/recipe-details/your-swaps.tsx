'use client'

import { useId } from 'react'
import { YOUR_SWAPS } from './constants'
import { SwapBox } from './swap-box'
import { useYourSwaps } from './use-your-swaps'
import { goneLine, goneOnSave } from './utils'
import { Alert, Button } from '@/components/common'
import { OFFLINE_MESSAGE } from '@/constants/offline'
import type { YourSwapsProps } from './types'

/**
 * Your swaps, at the foot of a recipe's ingredients, for someone signed in:
 * who sees them, whether their pantry counts them, how to offer a swap to
 * everyone for whoever can edit the recipe, and which kept are no longer
 * in it. Opened, a box for each thing the recipe needs, in its order, to
 * change them all with one Save. Changing them needs the internet.
 */
export function YourSwaps(props: Readonly<YourSwapsProps>) {
  const { view, editable, level } = props
  const {
    open,
    values,
    saving,
    problemOf,
    error,
    offline,
    intro,
    button,
    pantry,
    refs,
    start,
    cancel,
    change,
    save,
  } = useYourSwaps(props)
  const headingId = useId()
  const boxId = useId()
  const hintId = `${boxId}-hint`
  // One under the Ingredients heading
  const Heading = level === 2 ? 'h3' : 'h4'
  const offlineTitle = offline ? OFFLINE_MESSAGE : undefined
  const gone = goneLine(view.gone)
  const removed = goneOnSave(view.gone)

  return (
    <section
      aria-labelledby={headingId}
      className='mt-2 flex flex-col gap-3 border-t border-border-light pt-5'
    >
      <Heading
        id={headingId}
        ref={refs.heading}
        tabIndex={-1}
        className='font-display text-xl outline-none'
      >
        {YOUR_SWAPS.heading}
      </Heading>
      {open ? (
        <form onSubmit={save} noValidate className='flex flex-col gap-3'>
          {view.needs.length > 0 && (
            <p id={hintId} className='text-text-secondary'>
              {YOUR_SWAPS.hint}
            </p>
          )}
          {view.needs.map(({ match, name }, index) => (
            <SwapBox
              key={match}
              id={`${boxId}-${index}`}
              label={name}
              hintId={hintId}
              value={values[match] ?? ''}
              problem={problemOf(match)}
              disabled={saving}
              boxRef={refs.box(match)}
              onChange={value => change(match, value)}
            />
          ))}
          {removed && <p className='text-text-secondary'>{removed}</p>}
          <div className='flex flex-wrap gap-2'>
            <Button
              ref={refs.saver}
              type='submit'
              loading={saving}
              disabled={offline}
              title={offlineTitle}
            >
              Save
            </Button>
            <Button variant='secondary' disabled={saving} onClick={cancel}>
              Cancel
            </Button>
          </div>
          {error && <Alert tone='error'>{error}</Alert>}
        </form>
      ) : (
        <>
          <p>{intro}</p>
          {pantry && <p className='text-text-secondary'>{pantry}</p>}
          {editable && (
            <p className='text-text-secondary'>{YOUR_SWAPS.editors}</p>
          )}
          {gone && <p className='text-text-secondary'>{gone}</p>}
          <Button
            ref={refs.opener}
            variant='secondary'
            disabled={offline}
            title={offlineTitle}
            onClick={start}
            className='self-start'
          >
            {button}
          </Button>
        </>
      )}
    </section>
  )
}
