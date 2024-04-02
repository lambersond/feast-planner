import CircularProgress from '@mui/material/CircularProgress'
import Image from 'next/image'

export function Loader() {
  return (
    <div className='relative my-auto'>
      <svg width={0} height={0}>
        <defs>
          <linearGradient id='my_gradient' x1='0%' y1='0%' x2='0%' y2='100%'>
            <stop offset='0%' stopColor='#e01cd5' />
            <stop offset='100%' stopColor='#1CB5E0' />
          </linearGradient>
        </defs>
      </svg>
      <CircularProgress
        thickness={0.25}
        size={216}
        sx={{ 'svg circle': { stroke: 'url(#my_gradient)' } }}
      />
      <Image
        src='/logo.png'
        alt='logo'
        width={192}
        height={192}
        className='absolute block top-0 m-3'
      />
    </div>
  )
}
