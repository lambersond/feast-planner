'use client'

import { type MouseEvent, useEffect, useRef } from 'react'
import { IconButton } from '../buttons/icon-button'
import { CloseIcon } from '../icons/close'
import type { ModalProps } from './types'

const stopPropagation = (e: MouseEvent) => e.stopPropagation()

export function Modal({ title, children, isOpen = false, onClose }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  const handleClose = () => {
    !!dialogRef.current && dialogRef.current.close()
    onClose?.()
  }

  useEffect(() => {
    if (isOpen) {
      !!dialogRef.current && dialogRef.current.showModal()
    } else {
      !!dialogRef.current && dialogRef.current.close()
    }
  }, [isOpen])

  return (
    <dialog
      ref={dialogRef}
      className='bg-slate-700 w-full lg:w-1/2 h-[fit-content] max-h-screen relative z-[1100] rounded-xl shadow-xl backdrop:bg-slate-950 backdrop:opacity-75'
    >
      <div
        id='modal-header'
        className='flex justify-between items-center px-4 pt-4 text-white text-xl'
      >
        {title}
        <IconButton onClick={handleClose}>
          <CloseIcon />
        </IconButton>
      </div>
      <div id='modal-content' className='p-4 text-white' onClick={stopPropagation} tabIndex={0}>
        {children}
      </div>
    </dialog>
  )
}
