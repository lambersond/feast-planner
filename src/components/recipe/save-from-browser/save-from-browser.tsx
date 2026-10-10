'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'
import { BookOpenCheck, RotateCcw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { signIn, useSession } from 'next-auth/react'
import { BookmarkletSetup } from '../bookmarklet'
import {
  Alert,
  Button,
  CircularLoader,
  GoogleIcon,
  LogoLoader,
} from '@/components/common'
import { forgetCapture, useCapturedPage } from '@/hooks/use-captured-page'
import { useModals } from '@/hooks/use-modals'
import type { ImportedRecipe } from '../recipe-import'
import type { CapturedPage } from '@/utils/captured-page'

type Outcome =
  | { status: 'waiting' }
  | { status: 'importing' }
  | { status: 'imported'; imported: ImportedRecipe }
  | { status: 'failed'; message: string; signedOut: boolean }

function siteOf(url: string) {
  return new URL(url).hostname.replace(/^www\./, '')
}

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
      return { status: 'imported', imported: body as ImportedRecipe }
    }
    return {
      status: 'failed',
      message: body.message ?? "This recipe couldn't be read. Try again.",
      signedOut: response.status === 401,
    }
  } catch {
    return {
      status: 'failed',
      message: "Feast Picker couldn't be reached. Check your connection.",
      signedOut: false,
    }
  }
}

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className='flex w-full max-w-2xl flex-col gap-6 pt-8'>
      <h1 className='text-3xl font-bold tracking-tight'>{title}</h1>
      {children}
    </div>
  )
}

/**
 * Saves the recipe page the bookmarklet sent: it's read once someone's
 * signed in, then opened for them to review and save. Without a page, it
 * shows how to add the bookmarklet.
 */
export function SaveFromBrowser() {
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
      start(capture.page)
    }
  })

  if (capture.status === 'reading' || session === 'loading') {
    return <LogoLoader />
  }

  if (capture.status !== 'ready') {
    return (
      <Page title='Save recipes from any site'>
        {capture.status === 'invalid' && (
          <Alert tone='error'>
            That recipe page couldn’t be read. Open the recipe and use Save to
            Feast Picker again.
          </Alert>
        )}
        <BookmarkletSetup />
      </Page>
    )
  }

  const { page } = capture
  const site = siteOf(page.url)

  if (
    session === 'unauthenticated' ||
    (outcome.status === 'failed' && outcome.signedOut)
  ) {
    return (
      <Page title='Save a recipe'>
        <p className='text-text-secondary'>
          Sign in to save the recipe from {site} to your recipes.
        </p>
        <div>
          <Button
            variant='secondary'
            size='lg'
            icon={GoogleIcon}
            onClick={() => signIn('google', { callbackUrl: '/save' })}
          >
            Sign in with Google
          </Button>
        </div>
      </Page>
    )
  }

  if (outcome.status === 'failed') {
    return (
      <Page title='Save a recipe'>
        <Alert
          tone='error'
          action={
            <Button
              variant='secondary'
              size='sm'
              icon={RotateCcw}
              onClick={() => start(page)}
            >
              Try again
            </Button>
          }
        >
          {outcome.message}
        </Alert>
      </Page>
    )
  }

  if (outcome.status === 'imported') {
    const { recipe } = outcome.imported
    return (
      <Page title='Save a recipe'>
        <div className='flex flex-col items-start gap-4 rounded-2xl border border-border-light bg-card p-6 shadow-card'>
          <div>
            <p className='text-sm text-text-secondary'>From {site}</p>
            <p className='text-xl font-semibold'>
              {recipe.title || 'Untitled recipe'}
            </p>
          </div>
          <Button icon={BookOpenCheck} onClick={() => review(outcome.imported)}>
            Review and save
          </Button>
        </div>
      </Page>
    )
  }

  return (
    <Page title='Save a recipe'>
      <div className='flex flex-col items-center gap-2 py-16 text-center'>
        <CircularLoader label={`Reading the recipe from ${site}`} />
        <p className='text-sm text-text-secondary'>
          This can take a few seconds.
        </p>
      </div>
    </Page>
  )
}
