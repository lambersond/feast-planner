import 'server-only'
import { tidyItemName } from '@/utils/shopping-item-name'

// Control and format characters, such as bidi overrides and zero-width
// spaces, which tidyItemName keeps, and which could make a name show as
// something it isn't
const INVISIBLE = /[\p{Cc}\p{Cf}]/gu
const LETTER = /\p{L}/u
// Four digits or more in a row, as card, loyalty and product numbers have,
// and no food's name does
const LONG_NUMBER = /\d{4}/
// A price, such as "$3.99", "12,49", "59¢" or "99p": any currency sign,
// pennies and cents too
const PRICE = /\p{Sc}|\d[.,]\d{2}\b|\d\s?[pc]\b/iu
// What the web addresses stores and surveys use end with. A list, as food
// names have full stops too, as "Dr. Pepper" and "St. Agur" do.
const WEB_ENDINGS = [
  'com',
  'net',
  'org',
  'info',
  'biz',
  'shop',
  'store',
  'co',
  'io',
  'uk',
  'us',
  'ca',
  'au',
  'nz',
  'ie',
  'de',
  'fr',
  'es',
  'it',
  'nl',
]
// Receipts often print a survey's or the store's web address, in capitals,
// and often without "www." or "http", as "KROGER.COM" or "tesco.co.uk"
const ADDRESS = new RegExp(
  String.raw`@|www\.|http|[\p{L}\d-]\.(?:${WEB_ENDINGS.join('|')})\b`,
  'iu',
)
// The first half of a character a cut split in two
const HALF_A_CHARACTER = /[\uD800-\uDBFF]$/

/**
 * Text without what can't be seen, with each break between words one
 * space, and none at either end. Breaks are made spaces first, as tabs and
 * new lines are control characters too.
 */
export const plainText = (text: string) =>
  text
    .replaceAll(/\s+/g, ' ')
    .replaceAll(INVISIBLE, '')
    .replaceAll(/ +/g, ' ')
    .trim()

/**
 * A name AI gave without what can't be seen, tidied as the pantry tidies
 * what's added. Breaks between words stay spaces.
 */
export const visibleName = (name: string) => tidyItemName(plainText(name))

/**
 * Whether a name could be food: it has a letter, and nothing a receipt
 * prints that isn't, such as a card number, a price or a web address.
 */
export const couldBeFood = (name: string) =>
  LETTER.test(name) &&
  !LONG_NUMBER.test(name) &&
  !PRICE.test(name) &&
  !ADDRESS.test(name)

/** Text cut to a length, without splitting a character in two. */
export const cutTo = (text: string, length: number) =>
  text.slice(0, length).replace(HALF_A_CHARACTER, '').trimEnd()
