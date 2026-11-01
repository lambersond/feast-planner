import { Camera, CookingPot, ImagePlus } from 'lucide-react'
import { Alert, Button } from '@/components/common'
import type { AddPromptProps } from './types'

export function AddPrompt({
  preparing,
  problem,
  chooseRef,
  onTake,
  onChoose,
}: Readonly<AddPromptProps>) {
  return (
    <div className='flex flex-col items-center gap-3 p-4 text-center md:p-6'>
      <CookingPot aria-hidden className='size-16 max-md:hidden' />
      <div className='flex flex-col gap-0.5'>
        <p className='font-semibold text-text-primary'>
          Add a photo of your dish
        </p>
        {/* An upright photo loses half its height here on phones */}
        <p className='text-xs text-text-secondary'>
          Hold your phone sideways for the best fit.
        </p>
      </div>
      <div className='flex flex-wrap justify-center gap-2'>
        {/* Only phones and tablets have a camera to open straight away. A
            media query, so it wins over the button's own inline-flex. */}
        <Button
          variant='secondary'
          icon={Camera}
          disabled={preparing}
          onClick={onTake}
          className='not-pointer-coarse:hidden'
        >
          Take a photo
        </Button>
        <Button
          ref={chooseRef}
          variant='secondary'
          icon={ImagePlus}
          loading={preparing}
          onClick={onChoose}
        >
          Choose a photo
        </Button>
      </div>
      {problem && (
        <Alert tone='warning' className='text-left'>
          {problem}
        </Alert>
      )}
    </div>
  )
}
