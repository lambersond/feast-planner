'use client'

import { cloneElement, forwardRef, isValidElement } from 'react'
import {
  useMergeRefs,
  FloatingPortal,
  FloatingFocusManager,
} from '@floating-ui/react'
import { MoreVertIcon } from '../icons'
import { PopoverContext, usePopover } from './use-popover'
import { usePopoverState } from './use-popover-state'
import type {
  PopoverContainerProps,
  PopoverProps,
  PopoverTriggerProps,
} from './types'

function PopoverContainer({
  children,
  modal = false,
  ...restOptions
}: PopoverContainerProps) {
  const popover = usePopoverState({ modal, ...restOptions })
  return (
    <PopoverContext.Provider value={popover}>
      {children}
    </PopoverContext.Provider>
  )
}

const PopoverTrigger = forwardRef<
  HTMLElement,
  React.HTMLProps<HTMLElement> & PopoverTriggerProps
>(function PopoverTrigger({ children, asChild = false, ...props }, propRef) {
  const context = usePopover()
  // React 19 removed element.ref; refs are now regular props on the element.
  const childrenRef = isValidElement(children)
    ? (children.props as { ref?: React.Ref<HTMLElement> }).ref
    : undefined
  const ref = useMergeRefs([context.refs.setReference, propRef, childrenRef])

  const isContextMenu = context.trigger === 'contextmenu'
  const onContextMenuHandler = isContextMenu
    ? (e: React.MouseEvent) => {
        e.preventDefault()
        context.setOpen(true)
      }
    : undefined

  if (asChild && isValidElement(children)) {
    return cloneElement(
      children,
      context.getReferenceProps({
        ...props,
        ...(children.props as Record<string, any>),
        ref,
        onClick: (e: React.MouseEvent) => e.stopPropagation(),
        onContextMenu: onContextMenuHandler,
        'data-state': context.open ? 'open' : 'closed',
      } as any),
    )
  }

  return (
    <div
      ref={ref}
      data-state={context.open ? 'open' : 'closed'}
      onContextMenu={onContextMenuHandler}
      {...context.getReferenceProps(props)}
    >
      {children}
    </div>
  )
})

const PopoverContent = forwardRef<
  HTMLDivElement,
  React.HTMLProps<HTMLDivElement>
>(function PopoverContent({ style, ...props }, propRef) {
  const { context: floatingContext, ...context } = usePopover()
  const ref = useMergeRefs([context.refs.setFloating, propRef])
  // Opened from inside a modal, it goes in the modal, so it shows above it,
  // and Tab goes through it rather than out of the modal. Elsewhere, in the
  // page's body, as a null root would have it wait for one.
  const dialog =
    context.elements.domReference?.closest<HTMLElement>('[role="dialog"]') ??
    undefined

  if (!floatingContext.open) return

  return (
    <FloatingPortal root={dialog}>
      <FloatingFocusManager context={floatingContext} modal={context.modal}>
        <div
          ref={ref}
          className='z-1000 print:hidden'
          style={{ ...context.floatingStyles, ...style }}
          aria-describedby={context.descriptionId}
          {...context.getFloatingProps(props)}
          // Its heading names it, over what it's opened from, as a menu is
          {...(context.labelId ? { 'aria-labelledby': context.labelId } : {})}
        >
          {props.children}
        </div>
      </FloatingFocusManager>
    </FloatingPortal>
  )
})

export function Popover({
  asChild,
  content,
  modal,
  placement,
  asKabab,
  children,
  hidePopover,
  trigger,
  role,
  open,
  onOpenChange,
}: Readonly<PopoverProps>) {
  if (hidePopover) {
    return <>{children}</>
  }

  return (
    <PopoverContainer
      placement={placement}
      modal={modal}
      trigger={trigger}
      role={role}
      open={open}
      onOpenChange={onOpenChange}
    >
      <PopoverTrigger asChild={asChild}>
        {asKabab ? <Kebab /> : children}
      </PopoverTrigger>
      <PopoverContent>{content}</PopoverContent>
    </PopoverContainer>
  )
}

function Kebab() {
  return (
    <MoreVertIcon className='-mr-2 -mt-2 cursor-pointer rounded-full min-w-10 size-10 p-2 flex items-center justify-center text-text-secondary hover:bg-secondary/10' />
  )
}
