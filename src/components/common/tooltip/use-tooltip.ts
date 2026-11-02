import { useLayoutEffect, useMemo, useState } from 'react'
import {
  useFloating,
  autoUpdate,
  offset,
  flip,
  shift,
  useHover,
  useFocus,
  useClick,
  useDismiss,
  useRole,
  useInteractions,
} from '@floating-ui/react'
import type { TooltipOptions } from './types'

export function useTooltip({
  placement = 'top',
  anchor,
  openOnClick = false,
}: TooltipOptions = {}) {
  const [open, setOpen] = useState(false)

  const data = useFloating({
    placement,
    open,
    onOpenChange: setOpen,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(8),
      flip({
        crossAxis: placement.includes('-'),
        fallbackAxisSideDirection: 'start',
        padding: 8,
      }),
      shift({ padding: 8 }),
    ],
  })

  const context = data.context

  const { setPositionReference } = data.refs
  useLayoutEffect(() => {
    if (anchor) setPositionReference(anchor)
  }, [anchor, setPositionReference])

  const hover = useHover(context, {
    move: false,
    enabled: true,
    delay: {
      open: 200,
      close: 50,
    },
  })
  const focus = useFocus(context, {
    enabled: !openOnClick,
  })
  const click = useClick(context, { enabled: openOnClick })
  // A toggletip's Escape closes it first, before anything else on the page
  // hears it, such as the modal it's in
  const dismiss = useDismiss(context, { capture: { escapeKey: openOnClick } })
  const role = useRole(context, { role: 'tooltip' })

  const interactions = useInteractions([hover, focus, click, dismiss, role])

  return useMemo(
    () => ({
      open,
      setOpen,
      ...interactions,
      ...data,
    }),
    [open, setOpen, interactions, data],
  )
}

export type TooltipState = ReturnType<typeof useTooltip>
