import type { ReactNode } from 'react'

export function ComponentOrNull({
  children,
  condition,
}: Readonly<{ children: ReactNode; condition: boolean }>) {
  return condition ? <>{children}</> : undefined
}
