import { useId, useRef } from 'react'
import {
  ImageIcon,
  LinkIcon,
  type LucideIcon,
  MessagesSquare,
  PencilLine,
} from 'lucide-react'
import { useArrivalFocus } from './use-arrival-focus'
import { waysInOrder } from './utils'
import { TOUCH } from '@/constants'
import { useMediaQuery } from '@/hooks/use-media-query'
import type { ImportWaysProps, Way } from './types'

const TILES: Record<Way, { name: string; line: string; Icon: LucideIcon }> = {
  link: {
    name: 'Recipe link',
    line: 'From a blog, Pinterest or any recipe site.',
    Icon: LinkIcon,
  },
  photos: {
    name: 'Photos',
    line: 'Cookbook pages and handwritten cards.',
    Icon: ImageIcon,
  },
  assistant: {
    name: 'Your AI assistant',
    line: 'Tell it the recipe, then paste its answer.',
    Icon: MessagesSquare,
  },
  write: {
    name: 'Write it yourself',
    line: 'Start with an empty recipe.',
    Icon: PencilLine,
  },
}

/**
 * The ways to add a recipe, as a tile each, named by its name and described
 * by its line. They're in the page in the order they show, which puts photos
 * first on a phone or tablet. Back from a way, or starting over, the tile
 * opened last takes the focus; on first open none does, so the dialog has it.
 */
export function ImportWays({ opened, onOpen }: Readonly<ImportWaysProps>) {
  const id = useId()
  const touch = useMediaQuery(TOUCH)
  const openedRef = useRef<HTMLButtonElement>(null)
  useArrivalFocus(() => openedRef.current)

  return (
    <div className='grid grid-cols-2 gap-3'>
      {waysInOrder(touch).map(way => {
        const { name, line, Icon } = TILES[way]
        return (
          <button
            key={way}
            ref={way === opened ? openedRef : undefined}
            type='button'
            aria-labelledby={`${id}-${way}-name`}
            aria-describedby={`${id}-${way}-line`}
            onClick={() => onOpen(way)}
            className='flex min-h-42 cursor-pointer flex-col items-start gap-1 rounded-2xl border border-border-light bg-tertiary p-4 text-left transition-colors hover:border-border-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:min-h-35'
          >
            <span
              aria-hidden
              className='mb-2.5 grid size-10 place-items-center rounded-xl bg-paper text-primary'
            >
              <Icon className='size-5' />
            </span>
            <span id={`${id}-${way}-name`} className='font-bold'>
              {name}
            </span>
            <span
              id={`${id}-${way}-line`}
              className='text-sm text-text-secondary'
            >
              {line}
            </span>
          </button>
        )
      })}
    </div>
  )
}
