import type { Placement } from '@floating-ui/react'

export type TooltipProps = {
  children: React.ReactNode
  title?: React.ReactNode
  placement?: Placement
  asChild?: boolean
  contentContainerClasses?: string
  // Position against this element instead of the one that receives hover and
  // focus, e.g. an upright icon inside a rotated button whose bounding box is
  // much larger than what's visible.
  anchor?: Element | null
} & Pick<TooltipOptions, 'openOnClick'>

export type TooltipOptions = {
  placement?: Placement
  anchor?: Element | null
  /**
   * A toggletip: a click, tap, Enter or Space opens it and closes it again,
   * rather than focus, as a tap can't hover. A mouse's hover still shows it.
   */
  openOnClick?: boolean
}

export type TooltipContainerProps = {
  children: React.ReactNode
} & TooltipOptions
