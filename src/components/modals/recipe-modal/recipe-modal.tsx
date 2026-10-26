import { useEffect, useState } from 'react'
import { RecipeForm } from '../../recipe/recipe-form'
import { type ImportedRecipe, RecipeImport } from '../../recipe/recipe-import'
import { Alert, CircularLoader, Modal } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import { useDataApis } from '@/hooks/use-recipes'
import { findLink } from '@/utils/find-link'
import type { RecipeModalProps } from './types'
import type {
  RecipeDetail,
  RecipeInput,
  RecipeSummary,
} from '@/schemas/recipe-schema'
import type { ShrunkPhoto } from '@/utils/shrink-photo'

type Draft = ImportedRecipe & {
  manual: boolean
  /**
   * The photos it was read from, to offer as its photo. Only ever held here,
   * so they go with the form: never saved, nor kept with a saved draft.
   */
  photosRead?: ShrunkPhoto[]
}

// Wide enough for ingredient rows
const WIDTH = 'md:w-2xl!'

function Subtitle({ children }: Readonly<{ children: string }>) {
  return <p className='text-sm text-text-secondary'>{children}</p>
}

function isDetail(
  recipe: RecipeSummary | RecipeDetail,
): recipe is RecipeDetail {
  return 'ingredients' in recipe && 'steps' in recipe
}

// Ready to type into: one row each for the first ingredient and step, which
// are left out on saving if they're still empty
function emptyRecipe(url: string): RecipeInput {
  return {
    title: '',
    description: '',
    sourceUrl: findLink(url) ?? '',
    sourceName: '',
    imageUrl: '',
    prepTime: 0,
    cookTime: 0,
    totalTime: 0,
    servings: 0,
    calories: 0,
    tags: [],
    ingredients: [{ quantity: '', name: '' }],
    steps: [{ text: '' }],
    public: false,
  }
}

/** Loads the full recipe (ingredients and steps) when only a summary is known. */
function useRecipeDetail(recipe?: RecipeSummary | RecipeDetail) {
  const [detail, setDetail] = useState<RecipeDetail | undefined>(() =>
    recipe && isDetail(recipe) ? recipe : undefined,
  )
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (!recipe?.id || isDetail(recipe)) return

    let cancelled = false
    fetch(`/api/recipe/${recipe.id}`, { credentials: 'include' })
      .then(async response => {
        if (!response.ok) throw new Error('Not found')
        const body = (await response.json()) as RecipeDetail
        if (!cancelled) setDetail(body)
      })
      .catch(() => {
        if (!cancelled) setError("This recipe couldn't be loaded.")
      })

    return () => {
      cancelled = true
    }
  }, [recipe])

  return { detail, error }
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
        subtitle={
          <Subtitle>
            {draft.manual
              ? 'Fill in what you need. You can change it any time.'
              : 'Check what was imported and fix anything that’s off.'}
          </Subtitle>
        }
        isOpen={open}
        onClose={onClose}
        width={WIDTH}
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
        />
      </Modal>
    )
  }

  return (
    <Modal title='Add a recipe' isOpen={open} onClose={onClose} width={WIDTH}>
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
