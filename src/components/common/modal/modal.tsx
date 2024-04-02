'use client'

import Close from '@mui/icons-material/Close'
import IconButton from '@mui/material/IconButton'
import MuiModal from '@mui/material/Modal'
import Typography from '@mui/material/Typography'
import type { ModalProps } from './types'

export function Modal({ title, children, isOpen = false, onClose }: Readonly<ModalProps>) {
  return (
    <MuiModal open={isOpen} onClose={onClose}>
      <div className='modal bg-gray-800 rounded-lg shadow-xl p-4 overflow-hidden min-w-96 w-1/2'>
        <div className='flex justify-between items-center mb-3'>
          <Typography fontWeight='bold' variant='h5'>
            {title}
          </Typography>
          <IconButton onClick={onClose} className='p-2'>
            <Close fontSize='large' />
          </IconButton>
        </div>
        {children}
      </div>
    </MuiModal>
  )
}
