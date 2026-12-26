import type { SetDates } from '../types'
import type { PantryItem } from '@/schemas/types'

export type DatesLineProps = {
  item: Pick<PantryItem, 'storedOn' | 'expiresOn'>
  /** The browser's day, which the date is said from. */
  today: string
}

export type DatesPanelProps = {
  /** What the dates are for, as it was when the panel opened. */
  item: PantryItem
  /** The browser's day, the latest it can have been stored on. */
  today: string
  /** Saves the dates, answering how that went. */
  onSave: SetDates
  /** Closes the panel, throwing what was picked away. */
  onClose: VoidFunction
}

/** The dates as the panel's fields have them. */
export type DatesEntered = {
  /** The day it was stored, or '' when the field's empty. */
  storedOn: string
  /** The day it expires, or '' for none, or while it's half typed. */
  expiresOn: string
  /** Whether Expires on has a date half typed, which it gives as ''. */
  expiryUnfinished: boolean
}

/** What's wrong with each field's date, said under it. */
export type DatesProblems = { storedOn?: string; expiresOn?: string }
