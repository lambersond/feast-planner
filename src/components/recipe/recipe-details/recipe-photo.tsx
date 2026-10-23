'use client'

import { type Ref, useEffect, useRef, useState } from 'react'
import { Camera, CookingPot, ImagePlus, RotateCcw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { RecipePicture } from '../recipe-picture'
import { useSetPhotoBusy } from './photo-busy'
import { Alert, Button } from '@/components/common'
import { usePhotoInputs } from '@/hooks/use-photo-inputs'
import { useDataApis } from '@/hooks/use-recipes'
import {
  attachRecipePhoto,
  PhotoUploadError,
  type PickedPhoto,
  shrinkRecipePhoto,
  uploadRecipePhoto,
} from '@/utils/recipe-photo'
import { PhotoError } from '@/utils/shrink-photo'

/** How far adding a photo has got. */
type Adding =
  | { step: 'preparing' }
  | { step: 'saving'; photo: PickedPhoto }
  | { step: 'saved'; photo: PickedPhoto }
  | { step: 'failed'; photo?: PickedPhoto; message: string }

// Edge to edge on phones, beside the title on larger screens. It grows on
// phones to fit what's in it, such as a long reason a photo wasn't added
const FRAME =
  'relative -mx-4 grid min-h-46 place-items-center overflow-hidden bg-card text-text-tertiary outline-none sm:-mx-6 md:mx-0 md:aspect-4/3 md:max-w-110 md:flex-[1_1_22rem] md:rounded-[1.75rem] md:shadow-card'

const SIZES = '(min-width: 768px) 440px, 100vw'

// What screen readers hear as it goes. A photo not added is an alert
const STATUS: Partial<Record<Adding['step'], string>> = {
  preparing: 'Getting the photo ready…',
  saving: 'Saving photo…',
  saved: 'Photo saved.',
}

function problemWith(error: unknown) {
  return error instanceof PhotoError || error instanceof PhotoUploadError
    ? error.message
    : 'The photo couldn’t be saved. Check your connection.'
}

/**
 * Whether focus is still on the photo, or went with a button that's gone or
 * turned off, so it can move on. Not when the person moved it elsewhere.
 */
function focusIsIn(frame: HTMLElement | null) {
  const active = document.activeElement
  return (
    !active ||
    active === document.body ||
    !active.isConnected ||
    (active as HTMLButtonElement).disabled === true ||
    Boolean(frame?.contains(active))
  )
}

// The title follows, so screen readers skip it rather than hear it twice
function PagePhoto({ src }: Readonly<{ src: string }>) {
  return (
    <RecipePicture
      src={src}
      preload
      sizes={SIZES}
      iconClassName='size-14 md:size-20'
    />
  )
}

// Shown over the photo as it's sent. Screen readers hear the status instead
function SavingBadge() {
  return (
    <span
      aria-hidden
      className='absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full bg-scrim/60 px-3 py-1.5 text-sm font-medium text-on-scrim backdrop-blur-sm'
    >
      <span className='inline-block size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent' />
      Saving photo…
    </span>
  )
}

type NotAddedProps = {
  message: string
  retryRef: Ref<HTMLButtonElement>
  onRetry: VoidFunction
  onChooseAnother: VoidFunction
}

// Over the foot of the photo picked, so it's clear which wasn't added.
// Positioned, as the photo is, or the photo would cover it
function NotAdded({
  message,
  retryRef,
  onRetry,
  onChooseAnother,
}: Readonly<NotAddedProps>) {
  return (
    <div className='relative w-full self-end p-3 md:p-4'>
      <div className='rounded-lg bg-paper'>
        <Alert
          tone='error'
          action={
            <div className='flex flex-wrap gap-2'>
              <Button
                ref={retryRef}
                variant='secondary'
                size='sm'
                icon={RotateCcw}
                onClick={onRetry}
              >
                Try again
              </Button>
              <Button
                variant='secondary'
                size='sm'
                icon={ImagePlus}
                onClick={onChooseAnother}
              >
                Choose another
              </Button>
            </div>
          }
        >
          {message}
        </Alert>
      </div>
    </div>
  )
}

type AddPromptProps = {
  /** While a photo picked is got ready to send. */
  preparing: boolean
  /** Why the last photo picked couldn't be opened. */
  problem?: string
  chooseRef: Ref<HTMLButtonElement>
  onTake: VoidFunction
  onChoose: VoidFunction
}

function AddPrompt({
  preparing,
  problem,
  chooseRef,
  onTake,
  onChoose,
}: Readonly<AddPromptProps>) {
  return (
    <div className='flex flex-col items-center gap-3 p-4 text-center md:p-6'>
      <CookingPot aria-hidden className='size-16 max-md:hidden' />
      <div className='flex flex-col gap-0.5'>
        <p className='font-semibold text-text-primary'>
          Add a photo of your dish
        </p>
        {/* An upright photo loses half its height here on phones */}
        <p className='text-xs text-text-secondary'>
          Hold your phone sideways for the best fit.
        </p>
      </div>
      <div className='flex flex-wrap justify-center gap-2'>
        {/* Only phones and tablets have a camera to open straight away. A
            media query, so it wins over the button's own inline-flex. */}
        <Button
          variant='secondary'
          icon={Camera}
          disabled={preparing}
          onClick={onTake}
          className='not-pointer-coarse:hidden'
        >
          Take a photo
        </Button>
        <Button
          ref={chooseRef}
          variant='secondary'
          icon={ImagePlus}
          loading={preparing}
          onClick={onChoose}
        >
          Choose a photo
        </Button>
      </div>
      {problem && (
        <Alert tone='warning' className='text-left'>
          {problem}
        </Alert>
      )}
    </div>
  )
}

type AuthorsPhotoProps = {
  recipeId: number
  imageUrl: string
}

/**
 * The recipe's photo as its author sees it: with none, a place to add one,
 * saved as soon as it's picked, changing nothing else about the recipe.
 */
function AuthorsPhoto({ recipeId, imageUrl }: Readonly<AuthorsPhotoProps>) {
  const router = useRouter()
  const { replaceRecipe } = useDataApis()
  const setBusy = useSetPhotoBusy()
  const frame = useRef<HTMLDivElement>(null)
  const chooseButton = useRef<HTMLButtonElement>(null)
  const retryButton = useRef<HTMLButtonElement>(null)
  const [adding, setAdding] = useState<Adding>()
  // The photo the page showed last, to notice it change
  const [pagePhoto, setPagePhoto] = useState(imageUrl)

  // A photo added here stays under the page's copy while that loads. Any
  // other change, such as the photo removed in the edit form, starts afresh
  if (imageUrl !== pagePhoto) {
    setPagePhoto(imageUrl)
    if (adding?.step !== 'saved' || adding.photo.url !== imageUrl) {
      setAdding(undefined)
    }
  }

  const step = adding?.step

  // Edit waits until the page has the photo, or its form would open without
  // it, and saving that would take the photo off again
  const busy =
    step === 'preparing' ||
    step === 'saving' ||
    (adding?.step === 'saved' && imageUrl !== adding.photo.url)
  useEffect(() => {
    setBusy(busy)
    return () => setBusy(false)
  }, [busy, setBusy])

  // The buttons go as the photo's sent, so focus moves to the photo. If
  // it's not added, it moves to what can be done next
  useEffect(() => {
    if (!focusIsIn(frame.current)) return
    if (step === 'saving') frame.current?.focus()
    if (step === 'failed') {
      const next = retryButton.current ?? chooseButton.current
      next?.focus()
    }
  }, [step])

  // Sent once: trying again reuses the photo kept, unless the recipe can't
  // take it, when it's sent afresh
  const save = async (photo: PickedPhoto) => {
    setAdding({ step: 'saving', photo })
    let { url } = photo
    try {
      url ??= await uploadRecipePhoto(photo)
      const recipe = await attachRecipePhoto(recipeId, url)
      setAdding({ step: 'saved', photo: { ...photo, url: recipe.imageUrl } })
      // The recipe list shows it too, and the page gets it from the server
      replaceRecipe(recipe)
      router.refresh()
    } catch (error) {
      const refused = error instanceof PhotoUploadError && error.status === 422
      setAdding({
        step: 'failed',
        photo: { ...photo, url: refused ? undefined : url },
        message: problemWith(error),
      })
    }
  }

  const pick = async (file: File) => {
    setAdding({ step: 'preparing' })
    const photo = await shrinkRecipePhoto(file).catch((error: unknown) => {
      setAdding({ step: 'failed', message: problemWith(error) })
    })
    if (photo) await save(photo)
  }

  const { takePhoto, choosePhoto, inputs } = usePhotoInputs(pick)
  const picked = adding && 'photo' in adding ? adding.photo : undefined

  return (
    <div
      ref={frame}
      tabIndex={-1}
      role={imageUrl ? undefined : 'group'}
      aria-label={imageUrl ? undefined : 'Photo'}
      className={FRAME}
    >
      {imageUrl && (
        <>
          {adding?.step === 'saved' && (
            <RecipePicture src={adding.photo.preview} sizes={SIZES} />
          )}
          <PagePhoto src={imageUrl} />
        </>
      )}

      {!imageUrl && picked && (
        <>
          <RecipePicture
            src={picked.preview}
            alt='The photo you picked'
            sizes={SIZES}
          />
          {adding?.step === 'saving' && <SavingBadge />}
          {adding?.step === 'failed' && (
            <NotAdded
              message={adding.message}
              retryRef={retryButton}
              onRetry={() => save(picked)}
              onChooseAnother={choosePhoto}
            />
          )}
        </>
      )}

      {!imageUrl && !picked && (
        <AddPrompt
          preparing={adding?.step === 'preparing'}
          problem={adding?.step === 'failed' ? adding.message : undefined}
          chooseRef={chooseButton}
          onTake={takePhoto}
          onChoose={choosePhoto}
        />
      )}

      {!imageUrl && inputs}
      <p aria-live='polite' className='sr-only'>
        {step && STATUS[step]}
      </p>
    </div>
  )
}

type RecipePhotoProps = {
  recipeId: number
  /** The photo the recipe shows, or nothing. */
  imageUrl: string
  /** Only the recipe's author can add a photo. */
  isAuthor: boolean
}

/**
 * A recipe's photo at the top of its page. Its author, when it has none, can
 * add one right there, such as of the dish just cooked, without going
 * through Edit. Changing or removing a photo is for the edit form.
 */
export function RecipePhoto({
  recipeId,
  imageUrl,
  isAuthor,
}: Readonly<RecipePhotoProps>) {
  if (isAuthor) return <AuthorsPhoto recipeId={recipeId} imageUrl={imageUrl} />
  if (!imageUrl) return

  return (
    <div className={FRAME}>
      <PagePhoto src={imageUrl} />
    </div>
  )
}
