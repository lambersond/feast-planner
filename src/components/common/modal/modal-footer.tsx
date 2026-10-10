import type { ReactNode } from 'react'

/**
 * A modal's action buttons. They stay in view at the bottom while the
 * content scrolls, so long forms can be saved from anywhere.
 *
 * The negative offsets cancel the modal body's padding (p-3): sticky
 * elements stop at the padding edge, which would leave a gap under the bar.
 */
export function ModalFooter({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className='sticky -bottom-3 z-10 -mx-3 mt-6 -mb-3 flex flex-wrap items-center justify-end gap-2 border-t border-border-light bg-paper px-3 py-3'>
      {children}
    </div>
  )
}
