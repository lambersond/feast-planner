import { AI_READS_PER_DAY } from '@/constants'

/**
 * What's said once someone has had as many AI reads today as one person
 * can, which recipe links, recipe photos and receipts share.
 */
export const AI_LIMIT_REACHED = `AI reads up to ${AI_READS_PER_DAY} pages, photos and receipts a day for each person, and you’ve reached that today.`
