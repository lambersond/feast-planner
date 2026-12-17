import { NUMBER, numberOf } from './parse-ingredient'

// One week, the longest duration a recipe field accepts
export const MAX_MINUTES = 10_080

const PART = String.raw`(\d+(?:\.\d+)?)`
// Some sites write every part, years and months too, as Food Network does
// with "P0Y0M0DT0H20M0.000S". The M before T is months, the one after it
// minutes
const ISO_DURATION = new RegExp(
  `^P(?:${PART}Y)?(?:${PART}M)?(?:${PART}W)?(?:${PART}D)?(?:T(?:${PART}H)?(?:${PART}M)?(?:${PART}S)?)?$`,
  'i',
)

// Minutes in each part of an ISO duration, a year and a month taken at
// their shortest, which the one-week cap makes moot for a recipe
const ISO_MINUTES = [525_600, 40_320, 10_080, 1440, 60, 1, 1 / 60]

// Each part of a duration as people write it, by the minutes in one: a
// number as recipes write amounts ("2", "1.5", "1 1/2", "1½", "½") and its
// unit
const humanPart = (units: string) =>
  new RegExp(String.raw`(${NUMBER})\s*(?:${units})\b`, 'i')

const HUMAN_PARTS: [RegExp, number][] = [
  [humanPart('days?|d'), 1440],
  [humanPart('hours?|hrs?|h'), 60],
  [humanPart('minutes?|mins?|m'), 1],
]

/**
 * Converts a recipe duration to whole minutes. Accepts ISO 8601 durations
 * (`PT1H30M`, `P0DT20M`, `P0Y0M0DT0H20M0.000S`), as used by schema.org, and
 * loose text such as `1 hour 30 mins` or `1 1/2 hours`. Returns `undefined`
 * for missing, zero or unreadable values.
 */
export function parseDuration(value: unknown): number | undefined {
  if (typeof value === 'number') return toMinutes(value)
  if (typeof value !== 'string') return undefined

  const text = value.trim()
  if (!text) return undefined

  const iso = ISO_DURATION.exec(text)
  if (iso) {
    const parts = iso.slice(1).map(part => Number(part ?? 0))
    return toMinutes(
      parts.reduce(
        (total, part, index) => total + part * ISO_MINUTES[index],
        0,
      ),
    )
  }

  if (/^\d+(?:\.\d+)?$/.test(text)) return toMinutes(Number(text))

  let total = 0
  let matched = false
  for (const [pattern, factor] of HUMAN_PARTS) {
    const amount = numberOf(pattern.exec(text)?.[1] ?? '')
    if (amount !== undefined) {
      matched = true
      total += amount * factor
    }
  }

  return matched ? toMinutes(total) : undefined
}

function toMinutes(value: number): number | undefined {
  if (!Number.isFinite(value) || value <= 0) return undefined
  return Math.min(Math.round(value), MAX_MINUTES)
}
