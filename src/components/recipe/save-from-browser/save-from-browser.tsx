'use client'

import { BookOpenCheck, RotateCcw } from 'lucide-react'
import { signIn } from 'next-auth/react'
import { BookmarkletSetup } from '../bookmarklet'
import { siteOf } from '../utils/source-site'
import { useSavePage } from './use-save-page'
import {
  Alert,
  Button,
  CircularLoader,
  GoogleIcon,
  LogoLoader,
} from '@/components/common'
import { OFFLINE_MESSAGE } from '@/constants/offline'
import { useOffline } from '@/hooks/use-connectivity'
import type { ReactNode } from 'react'

function Page({
  title,
  children,
}: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <div className='flex w-full max-w-2xl flex-col gap-6 pt-8'>
      <h1 className='font-display text-3xl'>{title}</h1>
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
  const { session, capture, outcome, start, review } = useSavePage()
  // Signing in needs the internet, so offline it says so
  const offline = useOffline()

  if (capture.status === 'reading' || session === 'loading') {
    return <LogoLoader />
  }

  if (capture.status !== 'ready') {
    return (
      <Page title='Save recipes from any site'>
        {capture.status === 'invalid' && (
          <Alert tone='error'>
            That recipe page couldn’t be read. Open the recipe and use Save to
            Feast Planner again.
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
            disabled={offline}
            title={offline ? OFFLINE_MESSAGE : undefined}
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
