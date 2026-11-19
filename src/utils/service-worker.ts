/**
 * Starts Feast Planner's service worker, /sw.js, built from
 * src/service-worker, for the whole site: it shows notifications, and keeps
 * the app and what the person sees for offline. Fetched fresh each time, so
 * a change to it reaches every browser. Async, so a browser that won't let
 * the page have one, as in a sandboxed frame, where reading
 * navigator.serviceWorker throws, rejects rather than throwing.
 */
export async function registerServiceWorker() {
  return navigator.serviceWorker.register('/sw.js', {
    scope: '/',
    updateViaCache: 'none',
  })
}

// Registered once the page has loaded, so the worker's own download doesn't
// hold up the page's
function whenLoaded(then: VoidFunction) {
  if (document.readyState === 'complete') {
    then()
  } else {
    globalThis.addEventListener('load', then, { once: true })
  }
}

/**
 * Starts the service worker for everyone who opens Feast Planner, signed
 * in or not, as Chrome offers installing it by itself only to a site whose
 * worker answers page loads. Not in development, where it would get in the
 * way of reloading, nor in a browser without service workers. A failure is
 * only logged: the site works the same without it.
 */
export function startServiceWorker() {
  if (process.env.NODE_ENV !== 'production') return
  if (!('serviceWorker' in navigator)) return

  whenLoaded(() => {
    registerServiceWorker().catch((error: unknown) => {
      console.error('Feast Planner’s service worker didn’t start', error)
    })
  })
}
