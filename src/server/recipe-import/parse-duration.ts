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

const HUMAN_PARTS: [RegExp, number][] = [
  [/(\d+(?:\.\d+)?)\s*(?:days?|d)\b/i, 1440],
  [/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i, 60],
  [/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)\b/i, 1],
]

/**
 * Converts a recipe duration to whole minutes. Accepts ISO 8601 durations
 * (`PT1H30M`, `P0DT20M`, `P0Y0M0DT0H20M0.000S`), as used by schema.org, and loose text such as
 * `1 hour 30 mins`. Returns `undefined` for missing, zero or unreadable values.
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
    const match = pattern.exec(text)
    if (match) {
      matched = true
      total += Number(match[1]) * factor
    }
  }

  return matched ? toMinutes(total) : undefined
}

function toMinutes(value: number): number | undefined {
  if (!Number.isFinite(value) || value <= 0) return undefined
  return Math.min(Math.round(value), MAX_MINUTES)
}
