'use client'

import { Link2Off } from 'lucide-react'
import { useStopLink } from './use-stop-link'
import { Alert, Button } from '@/components/common'

/**
 * Stop sharing, for whoever made a link, from its page: there whatever
 * became of its recipe, which they may no longer be able to share.
 */
export function StopLinkButton({ token }: Readonly<{ token: string }>) {
  const { stopping, problem, stop } = useStopLink(token)

  return (
    <div className='flex flex-col gap-3'>
      <div>
        <Button
          variant='secondary'
          size='md'
          icon={Link2Off}
          loading={stopping}
          onClick={stop}
        >
          Stop sharing
        </Button>
      </div>
      {problem && <Alert tone='error'>{problem}</Alert>}
    </div>
  )
}
