import type { Placement } from '@floating-ui/react'

type PopoverPropsChildren = {
  content: React.ReactNode
  hidePopover?: boolean
  asKabab?: false
} & PopoverOptions &
  PopoverTriggerProps

type PopoverPropsKabab = {
  content: React.ReactNode
  hidePopover?: boolean
  asKabab: true
  children?: null
} & Pick<PopoverTriggerProps, 'asChild'> &
  PopoverOptions

export type PopoverProps = PopoverPropsChildren | PopoverPropsKabab

export interface PopoverTriggerProps {
  children: React.ReactNode
  asChild?: boolean
}

export interface PopoverOptions {
  placement?: Placement
  modal?: boolean
  trigger?: 'click' | 'contextmenu'
  /**
   * What it is to assistive technology: a dialog, by default, or a menu of
   * items to choose from, which its heading names once it has `setLabelId`.
   */
  role?: 'dialog' | 'menu'
  /** Whether it's open, for one that's opened from outside; else it opens itself. */
  open?: boolean
  /** Asks for it to open or close, with `open`. */
  onOpenChange?: (open: boolean) => void
}

export type PopoverContainerProps = {
  children: React.ReactNode
} & PopoverOptions
