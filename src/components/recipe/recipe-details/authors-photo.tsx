import { PhotoInputs } from '../photo-inputs'
import { RecipePicture } from '../recipe-picture'
import { AddPrompt } from './add-prompt'
import { PHOTO_FRAME, PHOTO_SIZES } from './constants'
import { NotAdded } from './not-added'
import { PagePhoto } from './page-photo'
import { SavingBadge } from './saving-badge'
import { useAddPhoto } from './use-add-photo'
import type { Adding, AuthorsPhotoProps } from './types'

// What screen readers hear as it goes. A photo not added is an alert
const STATUS: Partial<Record<Adding['step'], string>> = {
  preparing: 'Getting the photo ready…',
  saving: 'Saving photo…',
  saved: 'Photo saved.',
}

/**
 * The recipe's photo as its author, or anyone in their household, sees it:
 * with none, a place to add one, saved as soon as it's picked, changing
 * nothing else about the recipe.
 */
export function AuthorsPhoto({
  recipeId,
  imageUrl,
}: Readonly<AuthorsPhotoProps>) {
  const {
    adding,
    picked,
    frame,
    chooseButton,
    retryButton,
    save,
    takePhoto,
    choosePhoto,
    inputs,
  } = useAddPhoto(recipeId, imageUrl)
  const step = adding?.step

  return (
    <div
      ref={frame}
      tabIndex={-1}
      role={imageUrl ? undefined : 'group'}
      aria-label={imageUrl ? undefined : 'Photo'}
      className={PHOTO_FRAME}
    >
      {imageUrl && (
        <>
          {adding?.step === 'saved' && (
            <RecipePicture src={adding.photo.preview} sizes={PHOTO_SIZES} />
          )}
          <PagePhoto src={imageUrl} />
        </>
      )}

      {!imageUrl && picked && (
        <>
          <RecipePicture
            src={picked.preview}
            alt='The photo you picked'
            sizes={PHOTO_SIZES}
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

      {!imageUrl && <PhotoInputs {...inputs} />}
      <p aria-live='polite' className='sr-only'>
        {step && STATUS[step]}
      </p>
    </div>
  )
}
