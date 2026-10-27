'use client'

import { useSyncExternalStore } from 'react'
import { onIphoneOrIpad, openedAsApp } from '@/components/push/push-support'

/**
 * Whether Feast Planner can be installed on this device, and how:
 * - 'installed-here': it's open as the installed app
 * - 'just-installed': it was installed from this page
 * - 'can-prompt': the browser's own install dialog can be shown
 * - 'ios': on an iPhone or iPad, which adds it from Safari's Share menu
 * - 'manual': anything else, from the browser's menu: before the browser
 *   says it could install it, in a browser that never says, or once it's
 *   installed, as Chrome then says nothing
 */
export type InstallState =
  'installed-here' | 'just-installed' | 'can-prompt' | 'ios' | 'manual'

/** What the person said to the install dialog, or that there was none. */
export type InstallChoice = 'accepted' | 'dismissed' | 'unavailable'

// What Chrome sends a page it would install, before offering to itself.
// It's Chrome's own, so TypeScript doesn't know it.
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<unknown>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// The event, kept to show the install dialog from
let kept: BeforeInstallPromptEvent | undefined
// Whether its dialog's been shown, as it can be only once. It's kept once
// the person closes the dialog, so the way to install stays, as Chrome
// sends another straight away.
let used = false
// The dialog being shown, so a second tap waits for the same answer
let asking: Promise<InstallChoice> | undefined
let installed = false
let listening = false
const listeners = new Set<VoidFunction>()

function notify() {
  for (const listener of listeners) listener()
}

function subscribe(listener: VoidFunction) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// Not prevented, so Chrome can still offer installing in its own bar too
function keep(event: Event) {
  kept = event as BeforeInstallPromptEvent
  used = false
  notify()
}

function forget(event: BeforeInstallPromptEvent) {
  if (kept === event) kept = undefined
}

function noteInstalled() {
  kept = undefined
  installed = true
  notify()
}

function readInstallState(): InstallState {
  if (openedAsApp()) return 'installed-here'
  if (installed) return 'just-installed'
  if (kept) return 'can-prompt'
  if (onIphoneOrIpad()) return 'ios'
  return 'manual'
}

// Pages render on the server before the browser's known
const onServer = (): InstallState => 'manual'

/**
 * Starts listening for whether Feast Planner can be installed here. Call it
 * once, as soon as the app's code runs in the browser: Chrome says so once,
 * early, so a page opened later would miss it. It goes on listening while
 * the app's open, as Chrome says so again once the person closes its
 * dialog. Stopping it forgets what it heard.
 */
export function listenForInstall(): VoidFunction {
  if (listening) return () => {}
  listening = true

  // As a computer's Chrome moves the page into the app's own window once
  // it's installed
  const standalone = globalThis.matchMedia?.('(display-mode: standalone)')
  globalThis.addEventListener('beforeinstallprompt', keep)
  globalThis.addEventListener('appinstalled', noteInstalled)
  standalone?.addEventListener?.('change', notify)

  return () => {
    globalThis.removeEventListener('beforeinstallprompt', keep)
    globalThis.removeEventListener('appinstalled', noteInstalled)
    standalone?.removeEventListener?.('change', notify)
    listening = false
    kept = undefined
    used = false
    asking = undefined
    installed = false
    notify()
  }
}

// Shows the dialog, straight from the tap, as Chrome shows it only then
async function ask(event: BeforeInstallPromptEvent): Promise<InstallChoice> {
  try {
    await event.prompt()
    const { outcome } = await event.userChoice
    if (outcome === 'accepted') {
      installed = true
      forget(event)
    }
    return outcome
  } catch {
    forget(event)
    return 'unavailable'
  } finally {
    notify()
  }
}

/**
 * Shows the browser's dialog to install Feast Planner, when it can be, and
 * says what the person chose. Call it from a tap. When the dialog's been
 * shown already, and Chrome hasn't sent another, there's none: the way to
 * install is the browser's menu then.
 */
export function installApp(): Promise<InstallChoice> {
  if (asking) return asking
  if (!kept) return Promise.resolve('unavailable')
  if (used) {
    forget(kept)
    notify()
    return Promise.resolve('unavailable')
  }

  used = true
  const choice = ask(kept).finally(() => {
    if (asking === choice) asking = undefined
  })
  asking = choice
  return choice
}

/** Whether Feast Planner can be installed here, and how. */
export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, readInstallState, onServer)
}
