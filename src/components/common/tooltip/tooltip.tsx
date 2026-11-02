'use client'

import {
  cloneElement,
  createContext,
  forwardRef,
  isValidElement,
  useContext,
} from 'react'
import { useMergeRefs, FloatingPortal } from '@floating-ui/react'
import { type TooltipState, useTooltip } from './use-tooltip'
import type { TooltipContainerProps, TooltipProps } from './types'

const TooltipContext = createContext<TooltipState | undefined>(undefined)

const useTooltipContext = () => {
  const context = useContext(TooltipContext)

  return context as TooltipState
}

function TooltipContainer({ children, ...options }: TooltipContainerProps) {
  const tooltip = useTooltip(options)
  return (
    <TooltipContext.Provider value={tooltip}>
      {children}
    </TooltipContext.Provider>
  )
}

const TooltipTrigger = forwardRef<
  HTMLElement,
  React.HTMLProps<HTMLElement> & { asChild?: boolean }
>(function TooltipTrigger({ children, asChild = false, ...props }, propRef) {
  const context = useTooltipContext()
  // React 19 removed element.ref; refs are now regular props on the element.
  const childrenRef = isValidElement(children)
    ? (children.props as { ref?: React.Ref<HTMLElement> }).ref
    : undefined
  const ref = useMergeRefs([context.refs.setReference, propRef, childrenRef])

  if (asChild && isValidElement(children)) {
    return cloneElement(
      children,
      context.getReferenceProps({
        ...props,
        ...(children.props as Record<string, any>),
        ref,
        'data-state': context.open ? 'open' : 'closed',
      } as any),
    )
  }

  return (
    <button
      ref={ref}
      className='w-fit'
      data-state={context.open ? 'open' : 'closed'}
      {...context.getReferenceProps(props)}
    >
      {children}
    </button>
  )
})

const TooltipContent = forwardRef<
  HTMLDivElement,
  React.HTMLProps<HTMLDivElement>
>(function TooltipContent({ style, ...props }, propRef) {
  const context = useTooltipContext()
  const ref = useMergeRefs([context.refs.setFloating, propRef])

  if (!context.open) return

  return (
    <FloatingPortal>
      <div
        ref={ref}
        style={{
          ...context.floatingStyles,
          ...style,
        }}
        {...context.getFloatingProps(props)}
      />
    </FloatingPortal>
  )
})

export function Tooltip({
  children,
  title,
  placement,
  contentContainerClasses = 'max-w-[calc(100vw_- _8px)] bg-card text-text-primary px-3 py-1 mb-1 rounded-lg z-10000',
  asChild = false,
  anchor,
  openOnClick,
}: Readonly<TooltipProps>) {
  if (!title) return <>{children}</>

  return (
    <TooltipContainer
      placement={placement}
      anchor={anchor}
      openOnClick={openOnClick}
    >
      <TooltipTrigger asChild={asChild}>{children}</TooltipTrigger>
      <TooltipContent
        className={`tooltip print:hidden ${contentContainerClasses}`}
      >
        {title}
      </TooltipContent>
    </TooltipContainer>
  )
}
