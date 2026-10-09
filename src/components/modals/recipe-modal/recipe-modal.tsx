import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import CircularProgress from '@mui/material/CircularProgress'
import { Modal } from '../../common/modal'
import { RecipeForm } from '../../recipe/recipe-form'
import { type ImportedRecipe, RecipeImport } from '../../recipe/recipe-import'
import { useModals } from '@/hooks/use-modals'
import { useDataApis } from '@/hooks/use-recipes'
import type { RecipeModalProps } from './types'
import type {
  RecipeDetail,
  RecipeInput,
  RecipeSummary,
} from '@/schemas/recipe-schema'

function isDetail(
  recipe: RecipeSummary | RecipeDetail,
): recipe is RecipeDetail {
  return 'ingredients' in recipe && 'steps' in recipe
}

function emptyRecipe(url: string): RecipeInput {
  const sourceUrl = /^https?:\/\//i.test(url.trim()) ? url.trim() : ''
  return {
    title: '',
    description: '',
    sourceUrl,
    sourceName: '',
    imageUrl: '',
    prepTime: 0,
    cookTime: 0,
    totalTime: 0,
    servings: 0,
    tags: [],
    ingredients: [],
    steps: [],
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
  onSaved,
  open = true,
}: Readonly<RecipeModalProps>) {
  const { closeModal } = useModals()
  const { addRecipe, replaceRecipe } = useDataApis()
  const [imported, setImported] = useState<ImportedRecipe>()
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
      <Modal title='Edit Recipe' isOpen={open} onClose={onClose}>
        {editing.error && <Alert severity='error'>{editing.error}</Alert>}
        {!editing.detail && !editing.error && (
          <div className='flex justify-center p-8'>
            <CircularProgress aria-label='Loading recipe' />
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

  return (
    <Modal
      title={imported ? 'Review Recipe' : 'Add New Recipe'}
      isOpen={open}
      onClose={onClose}
    >
      {imported ? (
        <RecipeForm
          defaultValues={imported.recipe}
          warnings={imported.warnings}
          onSaved={handleSaved}
          onCancel={() => setImported(undefined)}
          cancelLabel='Start over'
        />
      ) : (
        <RecipeImport
          onImported={setImported}
          onManual={url =>
            setImported({
              recipe: emptyRecipe(url),
              warnings: [],
              found: false,
            })
          }
        />
      )}
    </Modal>
  )
}
