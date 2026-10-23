import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PhotoImport } from './photo-import'
import { PHOTO_DATA_LIMITS } from '@/schemas/recipe-schema'
import { PhotoError, shrinkPhoto } from '@/utils/shrink-photo'

// Browsers shrink photos with a canvas, which jsdom doesn't have
jest.mock('@/utils/shrink-photo', () => ({
  ...jest.requireActual('@/utils/shrink-photo'),
  shrinkPhoto: jest.fn(),
}))

const onImported = jest.fn()
const onManual = jest.fn()

const photo = (name: string) =>
  new File(['photo'], `${name}.jpg`, { type: 'image/jpeg' })

const IMPORTED = {
  recipe: { title: 'Scones' },
  warnings: ['Check it.'],
  found: true,
}

function reply(body: unknown, status = 200) {
  globalThis.fetch = jest.fn(() =>
    Promise.resolve({
      ok: status < 400,
      status,
      json: () => Promise.resolve(body),
    }),
  ) as never
}

const choose = (...files: File[]) =>
  userEvent.upload(screen.getByLabelText('Choose photos of the recipe'), files)

const sent = () =>
  JSON.parse(String(jest.mocked(globalThis.fetch).mock.calls[0][1]?.body))

beforeEach(() => {
  onImported.mockReset()
  onManual.mockReset()
  let count = 0
  jest.mocked(shrinkPhoto).mockImplementation(async () => {
    count++
    return {
      type: 'image/jpeg',
      data: `/9j/photo-${count}`,
      preview: `data:image/jpeg;base64,/9j/photo-${count}`,
    }
  })
  reply(IMPORTED)
})

function renderPhotos() {
  render(<PhotoImport onImported={onImported} onManual={onManual} />)
}

describe('components/recipe/recipe-import/photo-import', () => {
  it('reads the recipe in a photo, made smaller first', async () => {
    renderPhotos()

    await choose(photo('page'))

    expect(screen.getByRole('img', { name: 'Photo 1' })).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Read recipe from photo' }),
    )

    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/recipe/import/photo',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(sent()).toEqual({
      photos: [{ type: 'image/jpeg', data: '/9j/photo-1' }],
    })
    expect(onImported).toHaveBeenCalledWith(IMPORTED, expect.any(Array))
  })

  it('passes on the photos read, in order, to offer as the recipe’s photo', async () => {
    renderPhotos()

    await choose(photo('one'), photo('two'))
    await choose(photo('three'))
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove photo 2' }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Read recipe from 2 photos' }),
    )

    expect(onImported).toHaveBeenCalledWith(IMPORTED, [
      {
        type: 'image/jpeg',
        data: '/9j/photo-1',
        preview: 'data:image/jpeg;base64,/9j/photo-1',
      },
      {
        type: 'image/jpeg',
        data: '/9j/photo-3',
        preview: 'data:image/jpeg;base64,/9j/photo-3',
      },
    ])
  })

  it('reads a recipe over several pages, in order', async () => {
    renderPhotos()

    await choose(photo('one'), photo('two'))
    await choose(photo('three'))
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove photo 2' }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Read recipe from 2 photos' }),
    )

    expect(sent().photos.map(({ data }: { data: string }) => data)).toEqual([
      '/9j/photo-1',
      '/9j/photo-3',
    ])
  })

  it('takes up to four photos', async () => {
    renderPhotos()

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

  it('opens the camera on phones and tablets', () => {
    renderPhotos()

    expect(screen.getByRole('button', { name: 'Take a photo' })).toHaveClass(
      'not-pointer-coarse:hidden',
    )
    expect(screen.getByLabelText('Take a photo of the recipe')).toHaveAttribute(
      'capture',
      'environment',
    )
  })

  it('says when a photo can’t be opened', async () => {
    jest
      .mocked(shrinkPhoto)
      .mockRejectedValue(new PhotoError('That photo couldn’t be opened.'))
    renderPhotos()

    await choose(photo('heic'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That photo couldn’t be opened.',
    )
  })

  it('says why the photos couldn’t be read, and offers to fill it in', async () => {
    reply({ error: 'NOT_A_RECIPE', message: 'No recipe in that photo.' }, 422)
    renderPhotos()

    await choose(photo('cat'))
    await userEvent.click(
      screen.getByRole('button', { name: 'Read recipe from photo' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No recipe in that photo.',
    )
    expect(onImported).not.toHaveBeenCalled()
    await userEvent.click(
      screen.getByRole('button', { name: 'Fill it in manually' }),
    )
    expect(onManual).toHaveBeenCalled()
  })

  it('says when Feast Planner can’t be reached', async () => {
    globalThis.fetch = jest.fn(() =>
      Promise.reject(new Error('Offline')),
    ) as never
    renderPhotos()

    await choose(photo('page'))
    await userEvent.click(
      screen.getByRole('button', { name: 'Read recipe from photo' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Feast Planner couldn’t be reached.',
    )
  })

  it('doesn’t send photos too big to read together', async () => {
    const half = `/9j/${'A'.repeat(PHOTO_DATA_LIMITS.total / 2)}`
    jest.mocked(shrinkPhoto).mockResolvedValue({
      type: 'image/jpeg',
      data: half,
      preview: 'data:image/jpeg;base64,/9j/',
    })
    renderPhotos()

    await choose(photo('one'), photo('two'))
    await userEvent.click(
      screen.getByRole('button', { name: 'Read recipe from 2 photos' }),
    )

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Those photos are too big to read together.',
    )
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('waits while a link is being read', async () => {
    render(<PhotoImport onImported={onImported} onManual={onManual} disabled />)

    expect(screen.getByRole('button', { name: 'Choose photos' })).toBeDisabled()
  })
})
