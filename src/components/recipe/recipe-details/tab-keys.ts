/**
 * The tab a key moves to from `current`, as tabs do: the arrow keys go to
 * the one before or after, round from the ends, and Home and End to the
 * first and last. Other keys don't move.
 */
export function tabForKey<T>(tabs: readonly T[], current: T, key: string) {
  const index = tabs.indexOf(current)
  const moves: Record<string, T | undefined> = {
    ArrowLeft: tabs[(index + tabs.length - 1) % tabs.length],
    ArrowRight: tabs[(index + 1) % tabs.length],
    Home: tabs[0],
    End: tabs.at(-1),
  }
  // Only the keys above, not ones every object has, like "constructor"
  return Object.hasOwn(moves, key) ? moves[key] : undefined
}
