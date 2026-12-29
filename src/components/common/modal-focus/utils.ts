const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

// Tab and Shift+Tab cycle through the modal instead of the page behind. Focus
// that fell out, say because the button that had it went away, comes back in.
// What isn't shown, such as a hidden file input, can't take the focus, so it
// is left out. Browsers without checkVisibility count everything.
export function keepFocusInside(panel: HTMLElement, event: KeyboardEvent) {
  const focusable = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    element => element.checkVisibility?.() ?? true,
  )
  const first = focusable[0]
  const last = focusable.at(-1)
  const active = document.activeElement

  if (!first || !last) {
    event.preventDefault()
  } else if (!panel.contains(active)) {
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
  } else if (event.shiftKey && (active === first || active === panel)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}
