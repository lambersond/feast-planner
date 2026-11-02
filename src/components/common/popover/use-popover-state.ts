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
}: PopoverOptions = {}) {
  const [open, setOpen] = useState(false)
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
  const role = useRole(context)

  const interactions = useInteractions([click, dismiss, role])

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
