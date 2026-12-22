import type { ReactNode } from 'react'

/** One AI app's setup steps, folded under its name and a short note. */
export type SetupProps = {
  title: string
  note: string
  open?: boolean
  children: ReactNode
}

/** A section of tips, with the id its heading is found by. */
export type TipsSectionProps = {
  id: string
  title: string
  children: ReactNode
}
