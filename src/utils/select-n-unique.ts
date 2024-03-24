export function selectNUnique<T>(items: T[], n: number): T[] {
  const shuffledItems = [...items]

  // Fisher-Yates shuffle algorithm
  for (let i = shuffledItems.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffledItems[i], shuffledItems[j]] = [shuffledItems[j], shuffledItems[i]]
  }

  return shuffledItems.slice(0, n)
}
