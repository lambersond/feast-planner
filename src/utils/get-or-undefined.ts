export function getOrUndefined<T>(value: T | null | undefined): T | undefined {
  return value ? value : undefined
}
