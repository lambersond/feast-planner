import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PhotoPicker } from './photo-picker'
import { usePhotoPicker } from './use-photo-picker'
import { PhotoError, shrinkPhoto } from '@/utils/shrink-photo'

// Browsers shrink photos with a canvas, which jsdom doesn't have
jest.mock('@/utils/shrink-photo', () => ({
  ...jest.requireActual('@/utils/shrink-photo'),
  shrinkPhoto: jest.fn(),
}))

const photo = (name: string) =>
  new File(['photo'], `${name}.jpg`, { type: 'image/jpeg' })

// The picker as a reader shows it, with the reader's own warning
function Picker({ subject }: Readonly<{ subject: string }>) {
  const { photos, preparing, error, add, remove } = usePhotoPicker()
  return (
    <>
      <PhotoPicker
        photos={photos}
        preparing={preparing}
        disabled={false}
        onAdd={add}
        onRemove={remove}
        subject={subject}
      />
      {error && <p role='alert'>{error}</p>}
    </>
  )
}

const renderPicker = (subject = 'the recipe') =>
  render(<Picker subject={subject} />)

const choose = (...files: File[]) =>
  userEvent.upload(screen.getByLabelText('Choose photos of the recipe'), files)

beforeEach(() => {
  let count = 0
  jest.mocked(shrinkPhoto).mockImplementation(async () => {
    count++
    return {
      type: 'image/jpeg',
      data: `/9j/photo-${count}`,
      preview: `data:image/jpeg;base64,/9j/photo-${count}`,
    }
  })
})

describe('components/common/photo-picker', () => {
  it('takes up to four photos', async () => {
    renderPicker()

    await choose(...['1', '2', '3', '4', '5'].map(name => photo(name)))

    expect(screen.getByRole('alert')).toHaveTextContent('Add up to 4 photos.')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()

    await choose(...['1', '2', '3', '4'].map(name => photo(name)))
    expect(screen.getAllByRole('img')).toHaveLength(4)
    // With no room left, there's nothing more to add
    expect(
      screen.queryByRole('button', { name: 'Add a photo' }),
    ).not.toBeInTheDocument()
  })

  it('opens the camera on phones and tablets, saying what the photos are of', () => {
    renderPicker('the receipt')

    expect(screen.getByRole('button', { name: 'Take a photo' })).toHaveClass(
      'not-pointer-coarse:hidden',
    )
    expect(
      screen.getByLabelText('Take a photo of the receipt'),
    ).toHaveAttribute('capture', 'environment')
    expect(
      screen.getByLabelText('Choose photos of the receipt'),
    ).toBeInTheDocument()
  })

  it('says when a photo can’t be opened', async () => {
    jest
      .mocked(shrinkPhoto)
      .mockRejectedValue(new PhotoError('That photo couldn’t be opened.'))
    renderPicker()

    await choose(photo('heic'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That photo couldn’t be opened.',
    )
  })
})
