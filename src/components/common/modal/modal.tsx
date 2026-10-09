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
      <div className='modal flex flex-col bg-gray-800 h-screen md:h-auto md:max-h-[90vh] md:rounded-lg shadow-xl p-4 overflow-hidden w-screen md:min-w-96 md:w-2/3 lg:w-1/2 max-w-3xl'>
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
        <div className='overflow-y-auto min-h-0 flex-1 pt-2'>{children}</div>
      </div>
    </MuiModal>
  )
}
