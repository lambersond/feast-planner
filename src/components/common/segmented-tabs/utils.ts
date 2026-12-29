/** A tab's id, from what the ids of its tabs and panels start with. */
export function tabId(id: string, tab: string) {
  return `${id}-${tab}-tab`
}

/** The id of the panel a tab shows. */
export function panelId(id: string, tab: string) {
  return `${id}-${tab}`
}
