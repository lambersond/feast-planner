// Runs on Feast Planner's own pages to tell them the extension is installed,
// so they stop offering it. Pages ask with a message; it also says so as it
// starts, for pages that were already open when it was installed.
{
  const answer = {
    type: 'feast-planner:extension',
    version: chrome.runtime.getManifest().version,
  }

  globalThis.addEventListener('message', event => {
    if (
      event.source === globalThis &&
      event.data?.type === 'feast-planner:extension?'
    ) {
      globalThis.postMessage(answer, location.origin)
    }
  })
  globalThis.postMessage(answer, location.origin)
}
