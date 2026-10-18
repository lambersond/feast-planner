import { useEffect, useId, useRef, useState } from 'react'
import { FilePen, Trash2 } from 'lucide-react'
import { Alert, Button } from '@/components/common'
import {
  deleteDraft,
  type DraftSummary,
  fetchDraft,
  useDrafts,
} from '@/hooks/use-drafts'
import { useModals } from '@/hooks/use-modals'

function siteOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

const titleOf = (draft: Pick<DraftSummary, 'title'>) =>
  draft.title.trim() || 'Untitled recipe'

type DraftListProps = {
  /** A draft to open straight away, as from the extension's link. */
  openId?: number
  /** Called once that draft has been opened, or couldn't be. */
  onOpened?: () => void
}

/**
 * The recipes kept as drafts to finish, such as ones the extension found
 * without their steps. Finishing one opens it in the recipe form; saving it
 * there adds it to the recipes and drops the draft.
 */
export function DraftList({ openId, onOpened }: Readonly<DraftListProps>) {
  const headingId = useId()
  const { drafts, drop } = useDrafts()
  const { openModal } = useModals()
  const [error, setError] = useState<string>()
  const [opening, setOpening] = useState<number>()
  const opened = useRef(false)

  const finish = async (id: number) => {
    setError(undefined)
    setOpening(id)
    try {
      const draft = await fetchDraft(id)
      openModal('RecipeModal', {
        imported: draft,
        onSaved: () => {
          drop(id)
          // The recipe is saved, so a draft left behind is only clutter
          deleteDraft(id).catch(() => {})
        },
      })
    } catch (error_) {
      setError(
        error_ instanceof Error ? error_.message : 'That draft couldn’t open.',
      )
    }
    setOpening(undefined)
  }

  const discard = (draft: DraftSummary) => {
    setError(undefined)
    openModal('ConfirmationModal', {
      title: 'Discard this draft?',
      message: `“${titleOf(draft)}” will be deleted for good.`,
      confirmLabel: 'Discard draft',
      onConfirm: async () => {
        await deleteDraft(draft.id)
        drop(draft.id)
      },
    })
  }

  // The extension's link opens its draft once
  useEffect(() => {
    if (openId === undefined || opened.current) return
    opened.current = true
    finish(openId).finally(() => onOpened?.())
    // Only on arrival, so finish and onOpened changing don't open it again
  }, [openId])

  if (drafts.length === 0) {
    return error ? <Alert tone='error'>{error}</Alert> : undefined
  }

  return (
    <section
      aria-labelledby={headingId}
      className='flex flex-col gap-2 rounded-2xl border border-border-light bg-card px-4 pt-4 pb-2 sm:px-5'
    >
      <div>
        <h2 id={headingId} className='font-display text-xl'>
          Drafts to finish
        </h2>
        <p className='text-sm text-text-secondary'>
          Recipes that came in missing something. Finish one to add it to your
          recipes.
        </p>
      </div>
      {error && <Alert tone='error'>{error}</Alert>}
      <ul className='flex flex-col divide-y divide-border-light'>
        {drafts.map(draft => {
          const title = titleOf(draft)
          const from = draft.sourceName || siteOf(draft.sourceUrl)
          return (
            <li key={draft.id} className='flex items-center gap-3 py-2.5'>
              <div className='min-w-0 flex-1'>
                <p className='truncate font-display text-lg'>{title}</p>
                {(from || draft.warnings.length > 0) && (
                  <p className='truncate text-sm text-text-secondary'>
                    {[from, draft.warnings[0]].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
              <Button
                variant='secondary'
                size='sm'
                icon={FilePen}
                loading={opening === draft.id}
                aria-label={`Finish ${title}`}
                onClick={() => finish(draft.id)}
              >
                Finish
              </Button>
              <button
                type='button'
                aria-label={`Discard ${title}`}
                onClick={() => discard(draft)}
                className='grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-text-secondary transition-colors hover:bg-danger/10 hover:text-danger focus-visible:outline-2 focus-visible:outline-primary'
              >
                <Trash2 aria-hidden className='size-5' />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
