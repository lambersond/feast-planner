import { useRef, useState } from 'react'
import { AssistantImport } from './assistant-import'
import { ImportWays } from './import-ways'
import { LinkWay } from './link-way'
import { PhotoImport } from './photo-import'
import { useLinkImport } from './use-link-import'
import { usePasteRecipe } from './use-paste-recipe'
import type { PasteOpening } from './paste-reader/types'
import type { RecipeImportProps, Way, WayView } from './types'

/**
 * Step one of adding a recipe: a tile for each way, which opens just that
 * way. Read it from a link or photos, paste one written with the person's AI
 * assistant, or write it yourself, which opens an empty recipe at once. All
 * ways goes back to the tiles, and waits while a link or photos are read. A
 * recipe or a link to a chat put into the link field opens the assistant's
 * way with it. Each way starts fresh as its tile opens it. A caller can have
 * it open at one way rather than the tiles.
 */
export function RecipeImport({
  onImported,
  onManual,
  onLeave,
  opened,
  onOpen,
  way,
}: Readonly<RecipeImportProps>) {
  // Only the first recipe read goes on to the review, so a link read after
  // a recipe pasted meanwhile can't replace it
  const done = useRef(false)
  const onRead: RecipeImportProps['onImported'] = (...read) => {
    if (done.current) return
    done.current = true
    onImported(...read)
  }
  const [view, setView] = useState<WayView>(way ?? 'choose')
  const paste = usePasteRecipe(onRead)
  const openPaste = (opening: PasteOpening) => {
    setView('assistant')
    paste.openPaste(opening)
  }
  // Here rather than in its way, so a link still being read once a recipe
  // went to the paste box meanwhile keeps the tiles waiting
  const link = useLinkImport(onRead, openPaste)
  const toTiles = () => setView('choose')

  const open = (way: Way) => {
    onOpen(way)
    if (way === 'write') {
      onManual('')
      return
    }
    if (way === 'link') link.clear()
    if (way === 'assistant') paste.clear()
    setView(way)
  }

  switch (view) {
    case 'link': {
      return (
        <LinkWay
          link={link}
          onManual={onManual}
          onLeave={onLeave}
          onAllWays={toTiles}
        />
      )
    }
    case 'photos': {
      return (
        <PhotoImport
          onImported={onRead}
          onManual={() => onManual('')}
          onAllWays={toTiles}
        />
      )
    }
    case 'assistant': {
      return (
        <AssistantImport
          paste={paste}
          linkReading={link.importing}
          onAllWays={toTiles}
        />
      )
    }
    default: {
      return <ImportWays opened={opened} onOpen={open} />
    }
  }
}
