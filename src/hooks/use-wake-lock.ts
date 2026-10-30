import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

/** Why the screen stopped being kept on, without being turned off. */
export type WakeLockEnd =
  // The browser wouldn't keep it on, as under battery saver
  | 'refused'
  // It stopped keeping it on, and wouldn't again
  | 'lost'
  // No one touched the page for too long
  | 'idle'

// After this long without a touch, the screen can go off again, so a phone
// left with the page open doesn't stay lit all night
const TWO_HOURS = 2 * 60 * 60 * 1000

// What counts as a touch. Scrolling a part of the page doesn't bubble, so
// it's heard on the way down.
const TOUCHES = ['pointerdown', 'keydown', 'wheel', 'scroll'] as const
const LISTEN = { capture: true, passive: true }

// Browsers don't gain or lose the Screen Wake Lock API while a page is open
const unsubscribe = () => {}
const subscribe = () => unsubscribe
const canKeepOn = () => 'wakeLock' in navigator
// Pages render on the server, which can't know what the browser has
const onServer = () => false

type Listeners = {
  /** Once the screen is first kept on. */
  onHeld: VoidFunction
  /** Once it's stopped for good, other than by `release`. */
  onEnd: (why: WakeLockEnd) => void
}

/** The screen being kept on, to let go of. */
type KeptOn = { release: VoidFunction }

/**
 * Keeps the screen on until `release`. Browsers let go of a wake lock when
 * the page is hidden, so it's taken again once the page is back in view;
 * when the system lets go while it's in view, it's tried once more. It ends
 * by itself when the browser won't keep the screen on, and after `idleAfter`
 * without a touch.
 */
function keepScreenOn(idleAfter: number, { onHeld, onEnd }: Listeners): KeptOn {
  let lock: WakeLockSentinel | undefined
  let ended = false
  let lastTouch = Date.now()
  let timer: ReturnType<typeof setTimeout> | undefined

  const touched = () => {
    lastTouch = Date.now()
  }
  // Browsers can let go before saying so
  const holding = () => lock !== undefined && !lock.released

  // Lets go of the lock and stops listening, saying why when it wasn't asked
  const end = (why?: WakeLockEnd) => {
    if (ended) return
    ended = true
    clearTimeout(timer)
    for (const type of TOUCHES) {
      document.removeEventListener(type, touched, LISTEN)
    }
    document.removeEventListener('visibilitychange', onVisible)
    const held = lock
    lock = undefined
    void held?.release()
    if (why) onEnd(why)
  }

  // Takes a lock, false when the browser won't give one. One that comes
  // after it's ended, or while another is held, is let go straight away.
  const take = async () => {
    try {
      const taken = await navigator.wakeLock.request('screen')
      if (ended || holding()) {
        void taken.release()
      } else {
        lock = taken
        taken.addEventListener('release', () => onReleased(taken))
      }
      return true
    } catch {
      return false
    }
  }

  // A hidden page can't have one, so it waits until the page is back
  const takeAgain = () => {
    void take().then(taken => {
      if (!taken && document.visibilityState === 'visible') end('lost')
    })
  }

  // Let go of here, it's done with. Hidden, it's taken again once the page
  // is back; in view, the system let go, as battery saver can.
  const onReleased = (released: WakeLockSentinel) => {
    if (released !== lock) return
    lock = undefined
    if (document.visibilityState === 'visible') takeAgain()
  }

  // A phone's timers can wait while its screen is locked, so it checks for
  // a touch before keeping the screen on again
  const onVisible = () => {
    if (document.visibilityState !== 'visible' || holding()) return
    if (Date.now() - lastTouch >= idleAfter) end('idle')
    else takeAgain()
  }

  // Waits until it would be `idleAfter` since the last touch
  const waitForTouch = () => {
    const left = lastTouch + idleAfter - Date.now()
    if (left > 0) timer = setTimeout(waitForTouch, left)
    else end('idle')
  }

  void take().then(taken => {
    if (ended) return
    if (!taken) {
      end('refused')
      return
    }
    for (const type of TOUCHES) {
      document.addEventListener(type, touched, LISTEN)
    }
    document.addEventListener('visibilitychange', onVisible)
    lastTouch = Date.now()
    waitForTouch()
    onHeld()
  })

  return { release: () => end() }
}

/**
 * Keeps the screen from dimming and turning off, where the browser can,
 * from `toggle` until it's toggled again or the component goes. `ended` says
 * why it turned itself off: the browser wouldn't, or stopped, or the page
 * went `idleAfter` without a touch. Nothing is kept or sent anywhere.
 */
export function useWakeLock(idleAfter = TWO_HOURS) {
  const supported = useSyncExternalStore(subscribe, canKeepOn, onServer)
  const [on, setOn] = useState(false)
  const [ended, setEnded] = useState<WakeLockEnd>()
  const kept = useRef<KeptOn>(undefined)

  // Leaving the page lets the screen go off again
  useEffect(
    () => () => {
      kept.current?.release()
      kept.current = undefined
    },
    [],
  )

  const turnOn = () => {
    setEnded(undefined)
    const started = keepScreenOn(idleAfter, {
      onHeld: () => setOn(true),
      onEnd: why => {
        if (kept.current === started) kept.current = undefined
        setOn(false)
        setEnded(why)
      },
    })
    kept.current = started
  }

  // Also while the browser's still deciding, which lets go of what it gives
  const turnOff = () => {
    kept.current?.release()
    kept.current = undefined
    setOn(false)
  }

  const toggle = () => {
    if (!supported) return
    if (kept.current) turnOff()
    else turnOn()
  }

  const clearEnded = () => setEnded(undefined)

  return { supported, on, ended, toggle, clearEnded }
}
