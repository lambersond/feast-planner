import { useLayoutEffect, useMemo, useState } from 'react'
import {
  useFloating,
  autoUpdate,
  offset,
  flip,
  shift,
  useHover,
  useFocus,
  useDismiss,
  useRole,
  useInteractions,
} from '@floating-ui/react'
import type { TooltipOptions } from './types'

export function useTooltip({ placement = 'top', anchor }: TooltipOptions = {}) {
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
    enabled: true,
  })
  const dismiss = useDismiss(context)
  const role = useRole(context, { role: 'tooltip' })

  const interactions = useInteractions([hover, focus, dismiss, role])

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
