import { PHOTO_DATA_LIMITS } from '@/schemas/recipe-schema'
import { findLink } from '@/utils/find-link'
import { hasSeveralLines } from '@/utils/recipe-lines'
import type { BrowserWay, Failure } from './types'
import type { ShrunkPhoto } from '@/utils/types'

// When the hosting platform cut a slow import off, it answers 504 with a
// page of its own rather than Feast Planner's JSON. Any other answer that
// isn't JSON is a failure of Feast Planner's own, which a browser's page
// would meet too.
const GATEWAY_TIMEOUT = 504
const TOO_SLOW = 'The page took too long to read. Try again in a moment.'
const NOT_IMPORTED = "That link couldn't be imported."

/**
 * Why a link wasn't imported, from the import's answer: its status, and its
 * body, or undefined when it isn't JSON.
 */
export function importFailure(
  status: number,
  body: Record<string, unknown> | undefined,
  link: string,
): Failure {
  if (!body) {
    return status === GATEWAY_TIMEOUT
      ? { message: TOO_SLOW, browserLink: link }
      : { message: NOT_IMPORTED }
  }

  // An older server only said when the site turned the import away
  const browserMayReach =
    typeof body.browserMayReach === 'boolean'
      ? body.browserMayReach
      : body.error === 'REFUSED'
  return {
    message: typeof body.message === 'string' ? body.message : NOT_IMPORTED,
    browserLink: browserMayReach ? link : undefined,
  }
}

/** What the link field says while a slow page is still being read. */
export function stillReadingHint(way: BrowserWay) {
  const ways =
    way.kind === 'bookmark'
      ? 'the Save to Feast Planner bookmark'
      : 'the Feast Planner extension or the Save to Feast Planner bookmark'
  return `Still reading. If this site is slow, ${ways} can read it straight from your browser.`
}

export const photosPhrase = (count: number) =>
  count === 1 ? 'photo' : `${count} photos`

/** Such as "2 photos ready to read", for screen readers. */
export const photosReady = (count: number) =>
  `${count} ${count === 1 ? 'photo' : 'photos'} ready to read`

/** Whether photos are too big for the server to read together. */
export const tooBigToRead = (photos: ShrunkPhoto[]) =>
  photos.reduce((total, photo) => total + photo.data.length, 0) >
  PHOTO_DATA_LIMITS.total

// How much a paste has to be for the paste box to read it at once
const MIN_PASTED_CHARACTERS = 40

/**
 * Whether the paste box went from blank to several lines in one change, as a
 * paste, a keyboard's clipboard suggestion or a drop does, but typing never
 * does, so what came in can be read at once.
 */
export function cameAtOnce(before: string, after: string) {
  return (
    !before.trim() &&
    after.trim().length >= MIN_PASTED_CHARACTERS &&
    hasSeveralLines(after)
  )
}

// Words in the link field past which it's text rather than a link
const MIN_TEXT_WORDS = 12

/**
 * Whether what's in the link field is text without a link, such as a
 * recipe put there without a paste, its line breaks taken out by the field.
 */
export function isTextNotLink(value: string) {
  const words = value.trim().split(/\s+/)
  return words.length >= MIN_TEXT_WORDS && !findLink(value)
}
