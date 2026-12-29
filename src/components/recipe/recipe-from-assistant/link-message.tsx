import { Alert } from '@/components/common'
import type { LinkMessageProps, LinkMessageWords } from './types'

const WORDS: Record<LinkMessageProps['problem'], LinkMessageWords> = {
  none: {
    title: 'No recipe here',
    text: 'This page opens recipes your AI assistant sends to Feast Planner. Open the link from your chat again.',
  },
  unsupported: {
    title: 'This browser can’t open it',
    text: 'Update your browser, or open the link in another one.',
  },
  damaged: {
    title: 'This link didn’t come through whole',
    text: 'Part of it is missing or changed, so Feast Planner can’t read the recipe. Ask your assistant to send the recipe to Feast Planner again, and open the new link. If that keeps happening, ask it to write the recipe out, copy its answer, and in Feast Planner choose Add a recipe, then Your AI assistant.',
    error: true,
  },
}

/** Why a link from an assistant shows no recipe, and what to do about it. */
export function LinkMessage({ problem }: Readonly<LinkMessageProps>) {
  const { title, text, error } = WORDS[problem]

  return (
    <section className='flex w-full max-w-2xl flex-col gap-6 pt-8'>
      <h1 className='font-display text-3xl'>{title}</h1>
      {error ? (
        <Alert tone='error'>{text}</Alert>
      ) : (
        <p className='text-text-secondary'>{text}</p>
      )}
    </section>
  )
}
