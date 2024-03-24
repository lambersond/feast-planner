import { Button } from '../button'
import { Sizes } from './constants'
import { IconButtonProps } from './types'

export function IconButton({ children, size = 'md', ...props }: IconButtonProps) {
  return (
    <Button className={Sizes[size]} size='icon' variant='icon' {...props} tabIndex={-1}>
      {children}
    </Button>
  )
}
