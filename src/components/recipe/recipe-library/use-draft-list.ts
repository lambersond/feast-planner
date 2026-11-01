import { useEffect, useRef, useState } from 'react'
import { deleteDraft, fetchDraft, useDrafts } from './use-drafts'
import { titleOf } from './utils'
import { useModals } from '@/hooks/use-modals'
import type { DraftListProps, DraftSummary } from './types'

/**
 * The drafts to finish, with finishing one in the recipe form and asking
 * before discarding one. The extension's draft, when there is one, opens as
 * the list arrives.
 */
export function useDraftList({ openId, onOpened }: DraftListProps) {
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
    void finish(openId).finally(() => onOpened?.())
    // Only on arrival, so finish and onOpened changing don't open it again
  }, [openId])

  return { drafts, error, opening, finish, discard }
}
