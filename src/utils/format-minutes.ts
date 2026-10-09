/** Formats minutes for display: 45 → "45 min", 90 → "1 hr 30 min". */
export function formatMinutes(minutes?: number) {
  if (!minutes || minutes <= 0) return ''

  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  return [hours > 0 && `${hours} hr`, rest > 0 && `${rest} min`]
    .filter(Boolean)
    .join(' ')
}
