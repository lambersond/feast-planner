// Shown over the photo as it's sent. Screen readers hear the status instead
export function SavingBadge() {
  return (
    <span
      aria-hidden
      className='absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full bg-scrim/60 px-3 py-1.5 text-sm font-medium text-on-scrim backdrop-blur-sm'
    >
      <span className='inline-block size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent' />
      Saving photo…
    </span>
  )
}
