import type { ReactNode } from 'react'

/**
 * A modal's action buttons. They stay in view at the bottom while the
 * content scrolls, so long forms can be saved from anywhere.
 *
 * The negative offsets cancel the modal body's padding (px-5 pb-5): sticky
 * elements stop at the padding edge, which would leave a gap under the bar.
 */
export function ModalFooter({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className='sticky -bottom-5 z-10 -mx-5 mt-6 -mb-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-700 bg-slate-800 px-5 py-3'>
      {children}
    </div>
  )
}
