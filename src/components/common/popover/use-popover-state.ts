import { useMemo, useState } from 'react'
import {
  useFloating,
  autoUpdate,
  offset,
  flip,
  shift,
  useClick,
  useDismiss,
  useRole,
  useInteractions,
} from '@floating-ui/react'
import type { PopoverOptions } from './types'

export function usePopoverState({
  placement = 'bottom',
  modal,
  trigger = 'click',
  role = 'dialog',
  open: openAsked,
  onOpenChange,
}: PopoverOptions = {}) {
  const [openHere, setOpenHere] = useState(false)
  // Open as it's told to be, when it's told, as when it opens on a long
  // press, or else as it's clicked
  const open = openAsked ?? openHere
  const setOpen = onOpenChange ?? setOpenHere
  const [labelId, setLabelId] = useState<string | undefined>()
  const [descriptionId, setDescriptionId] = useState<string | undefined>()

  const data = useFloating({
    placement,
    open,
    onOpenChange: setOpen,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(5),
      flip({
        crossAxis: placement.includes('-'),
        fallbackAxisSideDirection: 'end',
        padding: 5,
      }),
      shift({ padding: 5 }),
    ],
  })

  const context = data.context

  const click = useClick(context, {
    enabled: trigger === 'click',
  })
  // Escape closes it first, before anything else on the page hears it, such
  // as the modal it's in
  const dismiss = useDismiss(context, { capture: { escapeKey: true } })
  const aria = useRole(context, { role })

  const interactions = useInteractions([click, dismiss, aria])

  return useMemo(
    () => ({
      open,
      setOpen,
      ...interactions,
      ...data,
      modal,
      trigger,
      labelId,
      descriptionId,
      setLabelId,
      setDescriptionId,
    }),
    [open, setOpen, interactions, data, modal, trigger, labelId, descriptionId],
  )
}

export type PopoverState = ReturnType<typeof usePopoverState>
