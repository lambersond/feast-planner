/**
 * Whether Feast Planner can be installed on this device, and how:
 * - 'installed-here': it's open as the installed app
 * - 'just-installed': it was installed from this page
 * - 'can-prompt': the browser's own install dialog can be shown
 * - 'ios': on an iPhone or iPad, which adds it from Safari's Share menu
 * - 'manual': anything else, from the browser's menu: before the browser
 *   says it could install it, in a browser that never says, or once it's
 *   installed, as Chrome then says nothing
 */
export type InstallState =
  'installed-here' | 'just-installed' | 'can-prompt' | 'ios' | 'manual'

/** What the person said to the install dialog, or that there was none. */
export type InstallChoice = 'accepted' | 'dismissed' | 'unavailable'
