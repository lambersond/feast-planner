/** One thing to tick. */
export type TickRow = {
  /** Which row it is, as `ticked` and `onToggle` name it. */
  id: string
  /** What the row says, which names its checkbox. */
  label: string
  /** A short word on it, under the label, which describes its checkbox. */
  note?: string
}

export type TickListProps = {
  rows: TickRow[]
  /** The ids of the rows ticked. */
  ticked: string[]
  /** Told of the row whose checkbox was ticked or unticked. */
  onToggle: (id: string) => void
  /** What the list is called, where there's no heading to name it. */
  label?: string
  /** Whether every row is ticked, which Tick all says. */
  allTicked?: boolean
  /** Ticks every row, or none once all are; without it, there's no Tick all. */
  onTickAll?: VoidFunction
}
