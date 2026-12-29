'use client'

import { useRef } from 'react'
import clsx from 'clsx'
import { CookingPot, X } from 'lucide-react'
import { PageEndRoom } from '../page-end-room'
import { useWakeLock } from './use-wake-lock'
import type { CookingModeProps, WakeLockEnd } from './types'

const KEEPING_ON = 'The screen will stay on while you cook.'

// Why Cooking mode went off by itself, shown until dismissed or tapped again
const ENDED: Record<WakeLockEnd, string> = {
  refused:
    'This device wouldn’t keep the screen on. Battery saver can stop it.',
  lost: 'Cooking mode turned off, as this device stopped keeping the screen on. Battery saver can stop it.',
  idle: 'Cooking mode turned off after 2 hours without a touch.',
}

// In the bottom corner, above the tab bar on phones, as the Save from
// anywhere button is. With a mouse, that button is in the corner, so this
// goes above it. Each adds its own room, so none of them overlap.
const CORNER =
  'bottom-[calc(1.5rem+var(--below-tab-bar,0rem)+var(--below-save,0rem))]'
const ABOVE_THE_OTHERS =
  'max-md:[--below-tab-bar:calc(3.9375rem+max(0.625rem,env(safe-area-inset-bottom)))] pointer-fine:[--below-save:3.75rem]'

/**
 * A floating button that keeps the screen on while someone cooks from the
 * recipe, where the browser can. It turns off when tapped again, when they
 * leave the recipe, and after 2 hours without a touch.
 */
export function CookingMode({ signedIn }: Readonly<CookingModeProps>) {
  const { supported, on, ended, toggle, clearEnded } = useWakeLock()
  const button = useRef<HTMLButtonElement>(null)
  const corner = useRef<HTMLDivElement>(null)

  // Dismissing takes the message away, so focus goes back to the button
  // rather than to the top of the page
  const dismiss = () => {
    button.current?.focus()
    clearEnded()
  }

  // Shown only once the browser's known to have it, so nothing jumps
  if (!supported) return

  const message = ended ? ENDED[ended] : on && KEEPING_ON

  return (
    <>
      {/* As tall as the button, and the message above it while there's one,
          so they cover neither the last step nor the footer's links */}
      <PageEndRoom control={corner} />
      <div
        ref={corner}
        className={clsx(
          'fixed right-6 z-30 flex max-w-[calc(100vw-3rem)] flex-col items-end gap-2',
          CORNER,
          signedIn && ABOVE_THE_OTHERS,
        )}
      >
        <div
          className={clsx(
            ended
              ? 'flex w-72 max-w-full items-start gap-1 rounded-xl border border-border-light bg-paper py-2 pr-1 pl-3.5 text-sm text-text-primary shadow-xl'
              : 'contents',
          )}
        >
          <p
            aria-live='polite'
            className={clsx(ended ? 'min-w-0 flex-1 py-1' : 'sr-only')}
          >
            {message}
          </p>
          {ended && (
            <button
              type='button'
              aria-label='Dismiss'
              onClick={dismiss}
              className='-my-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
            >
              <X aria-hidden className='size-4' />
            </button>
          )}
        </div>
        <button
          ref={button}
          type='button'
          aria-pressed={on}
          onClick={toggle}
          className={clsx(
            'flex h-12 cursor-pointer items-center gap-2 rounded-full px-5 font-medium whitespace-nowrap shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            on
              ? 'bg-primary text-on-primary hover:bg-primary/90'
              : 'border border-border-light bg-tertiary text-text-primary hover:bg-card',
          )}
        >
          <CookingPot aria-hidden className='size-5' />
          {on ? 'Cooking mode on' : 'Cooking mode'}
        </button>
      </div>
    </>
  )
}
