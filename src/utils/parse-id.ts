import { MAX_ID } from '@/constants'

/** A database id from a URL segment, or undefined when it isn't one. */
export function parseId(value: string) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 && id <= MAX_ID ? id : undefined
}
