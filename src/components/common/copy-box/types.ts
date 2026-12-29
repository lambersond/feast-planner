import type { Ref } from 'react'

/** Whether text was just copied, or the browser wouldn't let it be. */
export type CopyState = 'idle' | 'copied' | 'failed'

export type CopyBoxProps = {
  ref?: Ref<HTMLTextAreaElement>
  /** Its id and name, unique on the page. */
  name: string
  label: string
  text: string
}
