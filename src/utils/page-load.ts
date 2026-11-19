/** Loads the page at `url` afresh, leaving nothing of this one in memory. */
export const loadPage = (url: string) => globalThis.location.assign(url)

/** Loads this page again, afresh. */
export const reloadPage = () => globalThis.location.reload()
