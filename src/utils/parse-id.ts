/** A database id from a URL segment, or undefined when it isn't one. */
export function parseId(value: string) {
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : undefined
}
