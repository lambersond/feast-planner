'use client'

import { useEffect } from 'react'
import { listenForInstall } from '@/components/install-app/install-state'
import { watchConnection } from '@/utils/connectivity-store'
import { startServiceWorker } from '@/utils/service-worker'

// Listened for as soon as the app's code runs in the browser, before React
// has drawn the page, as Chrome says it could install Feast Planner once,
// early, on whichever page is open
if (globalThis.window !== undefined) listenForInstall()

/**
 * Starts what every page of Feast Planner needs in the browser, whoever's
 * signed in: its service worker, and following whether it's offline.
 * Mounted once, with the providers.
 */
export function AppStart(): undefined {
  useEffect(() => {
    startServiceWorker()
  }, [])
  useEffect(() => watchConnection(), [])
}
