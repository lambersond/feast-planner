import { useState } from 'react'
import { useRecipeDetail } from './use-recipe-detail'
import { draftSubtitle, emptyRecipe } from './utils'
import { Alert, CircularLoader, Modal } from '@/components/common'
import { RecipeForm } from '@/components/recipe/recipe-form'
import { RecipeImport, type Way } from '@/components/recipe/recipe-import'
import { useModals } from '@/hooks/use-modals'
import { useDataApis } from '@/hooks/use-recipes'
import type { Draft, RecipeModalProps } from './types'
import type { RecipeDetail } from '@/schemas/types'

// Wide enough for ingredient rows
const WIDTH = 'md:w-2xl!'

// The form fills the modal's height whatever tab it shows, and lays out its
// own tabs, scroll area and Save bar in it
const FORM_LAYOUT = {
  fullHeight: true,
  disableContainerStyles: true,
  containerClassName: 'flex flex-col',
}

function Subtitle({ children }: Readonly<{ children: string }>) {
  return <p className='text-sm text-text-secondary'>{children}</p>
}

export function RecipeModal({
  recipe,
  imported,
  way,
  onSaved,
  open = true,
}: Readonly<RecipeModalProps>) {
  const { closeModal } = useModals()
  const { addRecipe, replaceRecipe } = useDataApis()
  const [draft, setDraft] = useState<Draft | undefined>(
    () => imported && { ...imported, manual: false },
  )
  const editing = useRecipeDetail(recipe)
  // Held here, as starting over shows the ways anew, and the tile opened
  // last takes the focus then: the way it opened at, until another opens
  const [opened, setOpened] = useState<Way | undefined>(way)
  // The way it opens at, until starting over shows the tiles
  const [startAt, setStartAt] = useState(way)

  const onClose = () => {
    closeModal('RecipeModal')
  }

  const startOver = () => {
    setDraft(undefined)
    setStartAt(undefined)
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
        {...FORM_LAYOUT}
        closeOnBackdropClick={false}
      >
        {editing.error && (
          <div className='p-3'>
            <Alert tone='error'>{editing.error}</Alert>
          </div>
        )}
        {!editing.detail && !editing.error && (
          <div className='px-3 py-16'>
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
        {...FORM_LAYOUT}
        closeOnBackdropClick={false}
      >
        <RecipeForm
          defaultValues={draft.recipe}
          warnings={draft.warnings}
          photosRead={draft.photosRead}
          onSaved={handleSaved}
          // A recipe imported elsewhere has nothing here to start over from
          onCancel={imported ? onClose : startOver}
          cancelLabel={imported ? 'Cancel' : 'Start over'}
          focusTitle={draft.manual}
          // Every paste needs an amount for each ingredient
          requireAmounts={draft.readFrom !== undefined}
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
        way={startAt}
        opened={opened}
        onOpen={setOpened}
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
