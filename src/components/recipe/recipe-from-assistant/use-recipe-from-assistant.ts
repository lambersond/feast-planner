import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { importedFromAssistant, type ImportedRecipe } from '../recipe-import'
import { canReadLinks, readAssistantLink } from './utils'
import { ASSISTANT_LINK } from '@/constants'
import { useModals } from '@/hooks/use-modals'
import type { LinkState, TakenLink } from './types'

const STORAGE_KEY = 'feast-planner:recipe-from-assistant'
const LINK_START = `#${ASSISTANT_LINK.key}=`

// For when the browser won't store it, such as in some private windows
let taken: string | undefined

/**
 * The recipe comes in the link, after `#r=`. It's kept for this tab, so it
 * lasts through signing in, and stays in the address bar too, until its
 * review opens: if signing in fails in a chat app's browser, the link can
 * still be opened in another browser from this page.
 */
function takeLink(): TakenLink {
  const { hash } = globalThis.location
  if (hash.startsWith(LINK_START)) {
    taken = hash.slice(LINK_START.length)
    try {
      sessionStorage.setItem(STORAGE_KEY, taken)
      return { data: taken, kept: true }
    } catch {
      // Too big to keep or not allowed; it's still read now
      return { data: taken, kept: false }
    }
  }

  try {
    const kept = sessionStorage.getItem(STORAGE_KEY)
    if (kept) return { data: kept, kept: true }
  } catch {
    // Not allowed; only what this page took is left
  }
  return { data: taken, kept: false }
}

/** Forgets the recipe that was sent, once it's saved. */
export function forgetLink() {
  taken = undefined
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing was kept
  }
}

// Takes the recipe out of the address bar, where it could be copied with
// the link. No history state is given: Next.js keeps its own on the entry
function dropHash() {
  const { hash, pathname, search } = globalThis.location
  if (hash) globalThis.history.replaceState(undefined, '', pathname + search)
}

// Reads the link before anyone signs in, so a damaged link shows as one
async function stateOf({ data, kept }: TakenLink): Promise<LinkState> {
  if (!data) return { status: 'none' }
  if (!canReadLinks()) return { status: 'unsupported' }
  const recipe = await readAssistantLink(data)
  const imported = recipe && importedFromAssistant(recipe)
  if (!imported) return { status: 'damaged' }
  return { status: 'ready', data, imported, kept }
}

/**
 * The recipe someone's AI assistant sent in a link, read from it on
 * arrival and each time another link opens in the tab. Once someone's
 * signed in, it's opened for them to review and save, once a link.
 */
export function useRecipeFromAssistant() {
  const { status: session } = useSession()
  const [link, setLink] = useState<LinkState>({ status: 'reading' })
  // The link whose review was opened, so it opens by itself only once
  const opened = useRef<string | undefined>(undefined)
  const { openModal } = useModals()
  const router = useRouter()

  const review = (imported: ImportedRecipe) => {
    openModal('RecipeModal', {
      imported,
      onSaved: saved => {
        forgetLink()
        router.push(`/recipes/${saved.id}`)
      },
    })
  }

  // A second link opened in this tab changes only the address's hash
  useEffect(() => {
    let mounted = true
    let latest = 0
    const read = () => {
      // Only the last link opened is shown, however long each takes to read
      const reading = ++latest
      void stateOf(takeLink()).then(state => {
        if (mounted && reading === latest) setLink(state)
      })
    }

    read()
    globalThis.addEventListener('hashchange', read)
    return () => {
      mounted = false
      globalThis.removeEventListener('hashchange', read)
    }
  }, [])

  useEffect(() => {
    if (link.status !== 'ready' || session !== 'authenticated') return
    dropHash()
    if (opened.current === link.data) return
    opened.current = link.data
    review(link.imported)
  })

  return { session, link, review }
}
