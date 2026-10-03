'use client'

import Close from '@mui/icons-material/Close'
import IconButton from '@mui/material/IconButton'
import MuiModal from '@mui/material/Modal'
import Typography from '@mui/material/Typography'
import type { ModalProps } from './types'

export function Modal({
  title,
  children,
  isOpen = false,
  onClose,
}: Readonly<ModalProps>) {
  return (
    <MuiModal open={isOpen} onClose={onClose} className='max-h-screen'>
      <div className='modal bg-gray-800 h-screen md:h-fit md:rounded-lg shadow-xl p-4 overflow-hidden w-screen md:min-w-96 md:w-1/2'>
        <div className='flex justify-between items-center mb-3'>
          <Typography
            variant='h5'
            sx={{
              fontWeight: 'bold',
            }}
          >
            {title}
          </Typography>
          <IconButton onClick={onClose} className='p-2'>
            <Close fontSize='large' />
          </IconButton>
        </div>
        <div className='overflow-y-auto max-h-full pt-2'>{children}</div>
      </div>
    </MuiModal>
  )
}
