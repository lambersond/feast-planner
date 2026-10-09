// One week, the longest duration a recipe field accepts
export const MAX_MINUTES = 10_080

const PART = String.raw`(\d+(?:\.\d+)?)`
const ISO_DURATION = new RegExp(
  `^P(?:${PART}W)?(?:${PART}D)?(?:T(?:${PART}H)?(?:${PART}M)?(?:${PART}S)?)?$`,
  'i',
)

const HUMAN_PARTS: [RegExp, number][] = [
  [/(\d+(?:\.\d+)?)\s*(?:days?|d)\b/i, 1440],
  [/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i, 60],
  [/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)\b/i, 1],
]

/**
 * Converts a recipe duration to whole minutes. Accepts ISO 8601 durations
 * (`PT1H30M`, `P0DT20M`), as used by schema.org, and loose text such as
 * `1 hour 30 mins`. Returns `undefined` for missing, zero or unreadable values.
 */
export function parseDuration(value: unknown): number | undefined {
  if (typeof value === 'number') return toMinutes(value)
  if (typeof value !== 'string') return undefined

  const text = value.trim()
  if (!text) return undefined

  const iso = ISO_DURATION.exec(text)
  if (iso) {
    const [, weeks, days, hours, minutes, seconds] = iso.map(Number)
    return toMinutes(
      (weeks || 0) * 10_080 +
        (days || 0) * 1440 +
        (hours || 0) * 60 +
        (minutes || 0) +
        (seconds || 0) / 60,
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
