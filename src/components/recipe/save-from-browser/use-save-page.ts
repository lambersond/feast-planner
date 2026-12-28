import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { importedFromServer } from '../utils/server-recipe'
import { forgetCapture, useCapturedPage } from './use-captured-page'
import { useModals } from '@/hooks/use-modals'
import type { Outcome } from './types'
import type { ImportedRecipe } from '../recipe-import'
import type { ServerImportedRecipe } from '../utils/types'
import type { CapturedPage } from '@/utils/types'

async function importPage(page: CapturedPage): Promise<Outcome> {
  try {
    const response = await fetch('/api/recipe/import/page', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(page),
    })
    const body = await response.json().catch(() => ({}))
    if (response.ok) {
      return {
        status: 'imported',
        imported: importedFromServer(body as ServerImportedRecipe),
      }
    }
    return {
      status: 'failed',
      message: body.message ?? "This recipe couldn't be read. Try again.",
      signedOut: response.status === 401,
    }
  } catch {
    return {
      status: 'failed',
      message: "Feast Planner couldn't be reached. Check your connection.",
      signedOut: false,
    }
  }
}

/**
 * The recipe page the bookmarklet sent, and how reading it is going. It's
 * read once someone's signed in, then opened for them to review and save.
 */
export function useSavePage() {
  const { status: session } = useSession()
  const capture = useCapturedPage()
  const [outcome, setOutcome] = useState<Outcome>({ status: 'waiting' })
  const started = useRef(false)
  const { openModal } = useModals()
  const router = useRouter()

  const review = (imported: ImportedRecipe) => {
    openModal('RecipeModal', {
      imported,
      onSaved: recipe => router.push(`/recipes/${recipe.id}`),
    })
  }

  const start = async (page: CapturedPage) => {
    started.current = true
    setOutcome({ status: 'importing' })
    const result = await importPage(page)
    setOutcome(result)
    if (result.status === 'imported') {
      forgetCapture()
      review(result.imported)
    }
  }

  // Once, as soon as there's a page and someone signed in to save it
  useEffect(() => {
    if (
      capture.status === 'ready' &&
      session === 'authenticated' &&
      !started.current
    ) {
      void start(capture.page)
    }
  })

  return { session, capture, outcome, start, review }
}
