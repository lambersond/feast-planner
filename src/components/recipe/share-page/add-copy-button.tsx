'use client'

import { BookPlus } from 'lucide-react'
import { useAddCopy } from './use-add-copy'
import { Alert, Button } from '@/components/common'

/** Add to my recipes, which makes the person a copy and opens it. */
export function AddCopyButton({ token }: Readonly<{ token: string }>) {
  const { adding, problem, add } = useAddCopy(token)

  return (
    <div className='flex flex-col gap-3'>
      <div>
        <Button size='lg' icon={BookPlus} loading={adding} onClick={add}>
          Add to my recipes
        </Button>
      </div>
      {problem && <Alert tone='error'>{problem}</Alert>}
    </div>
  )
}
