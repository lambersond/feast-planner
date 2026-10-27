'use client'

import {
  type ReactNode,
  useCallback,
  useId,
  useRef,
  useSyncExternalStore,
} from 'react'
import { Download } from 'lucide-react'
import { CARD } from './household-section'
import { Button } from '@/components/common'
import { HomeScreenSteps } from '@/components/install-app/home-screen-steps'
import {
  installApp,
  type InstallState,
  useInstallState,
} from '@/components/install-app/install-state'

const TEXT = 'text-text-secondary'
const NAME = 'font-semibold text-text-primary'

// What phone this is doesn't change while the page is open, and pages
// render on the server before it's known
const stop = () => {}
const subscribe = () => stop
const onServer = () => false

// Android, where an installed app goes on the Apps screen
function useOnAndroid() {
  return useSyncExternalStore(
    subscribe,
    () => /Android/.test(navigator.userAgent),
    onServer,
  )
}

// A Samsung phone puts a new app on its Home screen only when it's set to,
// so it can look as if installing did nothing
function OnTheAppsScreen() {
  return (
    <p className={TEXT}>
      Find it on your Apps screen. On a Samsung phone, to have it on your Home
      screen too, turn on <b className={NAME}>Add new apps to Home screen</b> in
      Home screen settings.
    </p>
  )
}

function FromTheMenu({ android }: Readonly<{ android: boolean }>) {
  if (!android) {
    return (
      <p className={TEXT}>
        To install it in Chrome or Edge, use the install icon in the address
        bar, or the browser’s menu.
      </p>
    )
  }
  return (
    <>
      <p className={TEXT}>
        To install it, open Chrome’s ⋮ menu and tap{' '}
        <b className={NAME}>Install app</b> (or Add to Home screen, then
        Install). If the menu says Open in app, it’s already installed.
      </p>
      <OnTheAppsScreen />
    </>
  )
}

/**
 * Feast Planner as an app on this device: a button that shows the
 * browser's dialog to install it, when the browser has one, and otherwise
 * how to install it from the browser's menu, or Safari's on an iPhone.
 */
export function InstallAppSection() {
  const headingId = useId()
  const textId = useId()
  const state = useInstallState()
  const android = useOnAndroid()
  // Once the install dialog's closed, focus goes to what's said in place of
  // the button, when the button's gone and taken focus with it. What's said
  // is drawn afresh for each state, so this runs as it's shown.
  const tapped = useRef(false)
  const takeFocus = useCallback((element: HTMLDivElement | null) => {
    if (!element || !tapped.current) return
    tapped.current = false
    const focused = document.activeElement
    if (!focused || focused === document.body) element.focus()
  }, [])

  const install = () => {
    tapped.current = true
    installApp()
  }

  const says: Record<InstallState, ReactNode> = {
    'can-prompt': (
      <>
        <p id={textId} className={TEXT}>
          Install Feast Planner on this device to open it from your Home screen,
          like any app.
        </p>
        <Button
          icon={Download}
          onClick={install}
          aria-describedby={textId}
          className='self-start'
        >
          Install app
        </Button>
      </>
    ),
    'just-installed': (
      <div role='status' className='flex flex-col gap-2'>
        <p className={TEXT}>Feast Planner is installed.</p>
        {android && <OnTheAppsScreen />}
      </div>
    ),
    'installed-here': (
      <p className={TEXT}>You’re using the Feast Planner app.</p>
    ),
    ios: (
      <div className={`flex flex-col gap-2 ${TEXT}`}>
        <p>
          On an iPhone or iPad, add Feast Planner to your Home Screen to open it
          like any app:
        </p>
        <HomeScreenSteps />
      </div>
    ),
    manual: <FromTheMenu android={android} />,
  }

  return (
    <section aria-labelledby={headingId} className={CARD}>
      <h2 id={headingId} className='text-xl font-bold'>
        Feast Planner app
      </h2>
      <div
        key={state}
        ref={takeFocus}
        tabIndex={-1}
        className='flex flex-col gap-4 focus:outline-none'
      >
        {says[state]}
      </div>
    </section>
  )
}
