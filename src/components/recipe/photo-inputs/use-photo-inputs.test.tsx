import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PhotoInputs } from './photo-inputs'
import { usePhotoInputs } from './use-photo-inputs'

function Picker({ onFile }: Readonly<{ onFile: (file: File) => void }>) {
  const { takePhoto, choosePhoto, inputs } = usePhotoInputs(onFile)
  return (
    <>
      <button type='button' onClick={takePhoto}>
        Take a photo
      </button>
      <button type='button' onClick={choosePhoto}>
        Choose a photo
      </button>
      <PhotoInputs {...inputs} />
    </>
  )
}

const soup = new File(['photo'], 'soup.jpg', { type: 'image/jpeg' })
const camera = () => screen.getByLabelText('Take a photo for the recipe')
const library = () => screen.getByLabelText('Choose a photo for the recipe')

describe('components/recipe/photo-inputs/use-photo-inputs', () => {
  it('opens the camera for Take a photo, and the device’s photos for Choose', async () => {
    render(<Picker onFile={jest.fn()} />)
    const opened = jest.spyOn(HTMLInputElement.prototype, 'click')

    await userEvent.click(screen.getByRole('button', { name: 'Take a photo' }))
    expect(opened.mock.contexts).toEqual([camera()])

    await userEvent.click(
      screen.getByRole('button', { name: 'Choose a photo' }),
    )
    expect(opened.mock.contexts).toEqual([camera(), library()])
    opened.mockRestore()
  })

  it('asks for photos, from the back camera on phones', () => {
    render(<Picker onFile={jest.fn()} />)

    expect(camera()).toHaveAttribute('accept', 'image/*')
    expect(camera()).toHaveAttribute('capture', 'environment')
    expect(library()).toHaveAttribute('accept', 'image/*')
    expect(library()).not.toHaveAttribute('capture')
    // Buttons in the app's style open them
    expect(camera()).toHaveClass('hidden')
    expect(library()).toHaveClass('hidden')
  })

  it('gives each photo picked, even the same one again', async () => {
    const onFile = jest.fn()
    render(<Picker onFile={onFile} />)

    await userEvent.upload(library(), soup)
    await userEvent.upload(library(), soup)
    await userEvent.upload(camera(), soup)

    expect(onFile.mock.calls).toEqual([[soup], [soup], [soup]])
    expect(library()).toHaveValue('')
  })

  it('gives nothing when the picker is closed without a photo', () => {
    const onFile = jest.fn()
    render(<Picker onFile={onFile} />)

    fireEvent.change(library(), { target: { files: [] } })

    expect(onFile).not.toHaveBeenCalled()
  })
})
