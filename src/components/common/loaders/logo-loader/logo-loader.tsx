import Image from 'next/image'

export function LogoLoader() {
  return (
    <div role='status' className='relative my-24 size-54 sm:my-32'>
      <svg
        viewBox='0 0 216 216'
        className='absolute inset-0 size-full animate-spin [animation-duration:1.6s]'
        aria-hidden
      >
        <defs>
          <linearGradient
            id='loader-gradient'
            x1='0%'
            y1='0%'
            x2='0%'
            y2='100%'
          >
            <stop offset='0%' stopColor='#e01cd5' />
            <stop offset='100%' stopColor='#1CB5E0' />
          </linearGradient>
        </defs>
        <circle
          cx='108'
          cy='108'
          r='106'
          fill='none'
          stroke='url(#loader-gradient)'
          strokeWidth='2'
          strokeLinecap='round'
          strokeDasharray='420 246'
        />
      </svg>
      <Image
        src='/logo.png'
        alt=''
        width={192}
        height={192}
        className='absolute inset-3'
      />
      <span className='sr-only'>Loading</span>
    </div>
  )
}
