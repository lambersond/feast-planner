import { useCallback, useEffect, useRef, useState } from 'react'
import { addressWith, settingIn, shownSetting } from './utils'
import type { SettingKey } from './types'

// The page's own address, as the browser has it now
const here = () => globalThis.location.href

/**
 * The setting open in its drawer, which the address says (`?open=reminder`),
 * so Back closes it and a link can open it. Opening one adds an entry to the
 * history, which closing it goes back from; one the address opened, from a
 * link or a reload, is closed in place. Once it's closed, by any of those,
 * focus goes to its row, from `rowRef`. One the page leaves out (`hidden`)
 * doesn't open, and is closed, so the address doesn't keep it.
 */
export function useOpenSetting(hidden: readonly SettingKey[]) {
  const [inAddress, setInAddress] = useState<SettingKey>()
  // Whether the open drawer's entry was added here, so Back closes it
  const pushed = useRef(false)
  // The setting the address last opened, whose row closing it focuses
  const lastKey = useRef<SettingKey>(undefined)
  const rows = useRef(new Map<SettingKey, HTMLElement>())

  // What the address opens, as the page loads and as Back or Forward moves it
  useEffect(() => {
    const read = () => setInAddress(settingIn(globalThis.location.search))
    read()
    globalThis.addEventListener('popstate', read)
    return () => globalThis.removeEventListener('popstate', read)
  }, [])

  useEffect(() => {
    if (inAddress) {
      lastKey.current = inAddress
      return
    }
    pushed.current = false
    const closed = lastKey.current
    lastKey.current = undefined
    if (closed) rows.current.get(closed)?.focus()
  }, [inAddress])

  const openSetting = (key: SettingKey) => {
    pushed.current = true
    globalThis.history.pushState(undefined, '', addressWith(here(), key))
    setInAddress(key)
  }

  // Another setting in the same drawer, which one Back still closes
  const switchTo = (key: SettingKey) => {
    globalThis.history.replaceState(undefined, '', addressWith(here(), key))
    setInAddress(key)
  }

  const close = useCallback(() => {
    // Cleared first, so closing again before Back's done can't go back twice
    if (pushed.current) {
      pushed.current = false
      globalThis.history.back()
      return
    }
    globalThis.history.replaceState(undefined, '', addressWith(here()))
    setInAddress(undefined)
  }, [])

  const open = shownSetting(inAddress, hidden)
  const leftOut = inAddress !== undefined && open === undefined
  useEffect(() => {
    if (leftOut) close()
  }, [leftOut, close])

  const rowRef = useCallback(
    (key: SettingKey) => (element: HTMLElement | null) => {
      if (element) rows.current.set(key, element)
      else rows.current.delete(key)
    },
    [],
  )

  return { open, openSetting, switchTo, close, rowRef }
}
