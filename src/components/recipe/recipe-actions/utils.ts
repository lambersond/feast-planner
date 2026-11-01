// Throws when the clipboard is blocked, so the button doesn't claim success
export function copyPageLink() {
  return navigator.clipboard.writeText(globalThis.location.href)
}
