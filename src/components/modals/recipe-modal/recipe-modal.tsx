import { useState } from 'react'
import { useRecipeDetail } from './use-recipe-detail'
import { draftSubtitle, emptyRecipe } from './utils'
import { Alert, CircularLoader, Modal } from '@/components/common'
import { RecipeForm } from '@/components/recipe/recipe-form'
import { RecipeImport } from '@/components/recipe/recipe-import'
import { useModals } from '@/hooks/use-modals'
import { useDataApis } from '@/hooks/use-recipes'
import type { Draft, RecipeModalProps } from './types'
import type { RecipeDetail } from '@/schemas/types'

// Wide enough for ingredient rows
const WIDTH = 'md:w-2xl!'

// A field the form focuses, such as an ingredient without an amount when
// it's saved, comes into view above the Save bar rather than under it
const ABOVE_FOOTER = 'scroll-pb-24'

function Subtitle({ children }: Readonly<{ children: string }>) {
  return <p className='text-sm text-text-secondary'>{children}</p>
}

export function RecipeModal({
  recipe,
  imported,
  onSaved,
  open = true,
}: Readonly<RecipeModalProps>) {
  const { closeModal } = useModals()
  const { addRecipe, replaceRecipe } = useDataApis()
  const [draft, setDraft] = useState<Draft | undefined>(
    () => imported && { ...imported, manual: false },
  )
  const editing = useRecipeDetail(recipe)

  const onClose = () => {
    closeModal('RecipeModal')
  }

  const handleSaved = (saved: RecipeDetail) => {
    if (recipe) replaceRecipe(saved)
    else addRecipe(saved)
    onSaved?.(saved)
    onClose()
  }

  if (recipe) {
    return (
      <Modal
        title='Edit recipe'
        isOpen={open}
        onClose={onClose}
        width={WIDTH}
        containerClassName={ABOVE_FOOTER}
        closeOnBackdropClick={false}
      >
        {editing.error && <Alert tone='error'>{editing.error}</Alert>}
        {!editing.detail && !editing.error && (
          <div className='py-16'>
            <CircularLoader label='Loading recipe' />
          </div>
        )}
        {editing.detail && (
          <RecipeForm
            defaultValues={editing.detail}
            recipeId={editing.detail.id}
            editAs={editing.detail.editAs}
            imported={editing.detail.imported}
            sharedBy={editing.detail.sharedBy}
            onSaved={handleSaved}
            onCancel={onClose}
          />
        )}
      </Modal>
    )
  }

  if (draft) {
    return (
      <Modal
        title={draft.manual ? 'New recipe' : 'Review recipe'}
        subtitle={<Subtitle>{draftSubtitle(draft)}</Subtitle>}
        isOpen={open}
        onClose={onClose}
        width={WIDTH}
        containerClassName={ABOVE_FOOTER}
        closeOnBackdropClick={false}
      >
        <RecipeForm
          defaultValues={draft.recipe}
          warnings={draft.warnings}
          photosRead={draft.photosRead}
          onSaved={handleSaved}
          // A recipe imported elsewhere has nothing here to start over from
          onCancel={imported ? onClose : () => setDraft(undefined)}
          cancelLabel={imported ? 'Cancel' : 'Start over'}
          focusTitle={draft.manual}
          requireAmounts={draft.fromAssistant}
        />
      </Modal>
    )
  }

  return (
    <Modal
      title='Add a recipe'
      isOpen={open}
      onClose={onClose}
      width={WIDTH}
      // A stray click mustn't lose a recipe pasted or being read
      closeOnBackdropClick={false}
    >
      <RecipeImport
        onImported={(result, photosRead) =>
          setDraft({ ...result, manual: false, photosRead })
        }
        onLeave={onClose}
        onManual={url =>
          setDraft({
            recipe: emptyRecipe(url),
            warnings: [],
            found: false,
            manual: true,
          })
        }
      />
    </Modal>
  )
}
