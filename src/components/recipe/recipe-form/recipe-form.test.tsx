import { type ReactNode, useEffect } from 'react'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { RecipeForm } from './recipe-form'
import { RecipesProvider, useDataApis } from '@/hooks/use-recipes'
import {
  PhotoError,
  RECIPE_PHOTO,
  type ShrunkPhoto,
  shrinkPhoto,
} from '@/utils/shrink-photo'
import type { RecipeDetail, RecipeInput } from '@/schemas/recipe-schema'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
// Browsers shrink photos with a canvas, which jsdom doesn't have
jest.mock('@/utils/shrink-photo', () => ({
  ...jest.requireActual('@/utils/shrink-photo'),
  shrinkPhoto: jest.fn(),
}))

const draft: RecipeInput = {
  title: 'Tomato Soup',
  description: 'Bright and simple.',
  sourceUrl: 'https://soup.example.com/tomato',
  sourceName: 'Soup Site',
  imageUrl: '',
  prepTime: 10,
  cookTime: 30,
  totalTime: 40,
  servings: 4,
  calories: 180,
  tags: ['soup'],
  ingredients: [
    { quantity: '2 lbs', name: 'tomatoes' },
    { quantity: '1 tsp', name: 'salt', section: 'To finish' },
  ],
  steps: [{ text: 'Roast the tomatoes.' }, { text: 'Blend.' }],
  public: false,
}

const saved = { ...draft, id: 9, authorId: 1 } as RecipeDetail

const reply = (status: number, body: unknown) => ({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body),
})

function mockFetch(status: number, body: unknown) {
  const fetchMock = jest.fn().mockResolvedValue(reply(status, body))
  globalThis.fetch = fetchMock
  return fetchMock
}

// One reply for each request in turn, such as the photo's, then the recipe's
function mockFetches(...replies: [number, unknown][]) {
  const fetchMock = jest.fn()
  for (const [status, body] of replies) {
    fetchMock.mockResolvedValueOnce(reply(status, body))
  }
  globalThis.fetch = fetchMock
  return fetchMock
}

function sentBody(fetchMock: jest.Mock, call = 0) {
  return JSON.parse(fetchMock.mock.calls[call][1].body)
}

const PHOTO_URL =
  'https://store.public.blob.vercel-storage.com/recipe-photos/photo-a1b2.jpg'
const PREVIEW = 'data:image/jpeg;base64,/9j/4A=='
const SHRUNK: ShrunkPhoto = {
  type: 'image/jpeg',
  data: '/9j/4A==',
  preview: PREVIEW,
}

const pickPhoto = () =>
  userEvent.upload(
    screen.getByLabelText('Choose a photo for the recipe'),
    new File(['photo'], 'soup.jpg', { type: 'image/jpeg' }),
  )

// As a browser does once a photo's taken or chosen: the hidden input changes,
// and focus stays where it was. userEvent.upload focuses the input instead.
function changePhoto(label: string) {
  const input = screen.getByLabelText(label)
  Object.defineProperty(input, 'files', {
    configurable: true,
    value: [new File(['photo'], 'soup.jpg', { type: 'image/jpeg' })],
  })
  fireEvent.change(input)
}

// A big photo takes a moment to get ready. Resolves it when called.
function shrinkSlowly() {
  let finish: ((photo: ShrunkPhoto) => void) | undefined
  jest.mocked(shrinkPhoto).mockImplementation(
    () =>
      new Promise(resolve => {
        finish = resolve
      }),
  )
  return () => act(async () => finish?.(SHRUNK))
}

// Lets whatever the form was still doing finish
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 0)))

const photo = () => screen.queryByRole('img', { name: 'Recipe photo' })
const button = (name: string) => screen.getByRole('button', { name })
const photoGroup = () => screen.getByRole('group', { name: 'Photo' })
const offer = () =>
  screen.queryByRole('list', { name: 'Use one of the photos you read' })

// Seeds the recipe list so the form can count the user's public recipes
function WithRecipes({
  publicCount,
  children,
}: Readonly<{ publicCount: number; children: ReactNode }>) {
  const Seed = () => {
    const { setRecipes } = useDataApis()
    useEffect(() => {
      setRecipes(
        Array.from({ length: publicCount }, (_, i) => ({
          ...saved,
          id: 100 + i,
          public: true,
        })),
      )
    }, [setRecipes])
    return <>{children}</>
  }
  return (
    <RecipesProvider>
      <Seed />
    </RecipesProvider>
  )
}

beforeEach(() => {
  jest.mocked(useSession).mockReturnValue({
    data: { user: { id: 1 }, expires: '' },
    status: 'authenticated',
    update: jest.fn(),
  })
  jest.mocked(shrinkPhoto).mockResolvedValue(SHRUNK)
  // jsdom doesn't scroll
  Element.prototype.scrollIntoView = jest.fn()
})

describe('components/recipe/recipe-form', () => {
  it('shows the imported draft for review', () => {
    render(
      <RecipeForm
        defaultValues={draft}
        warnings={["We couldn't find the steps on this page."]}
        onSaved={jest.fn()}
      />,
    )

    expect(screen.getByLabelText(/Title/)).toHaveValue('Tomato Soup')
    expect(screen.getByLabelText('Prep (min)')).toHaveValue(10)
    expect(screen.getByLabelText('Calories each')).toHaveValue(180)
    expect(screen.getByLabelText('Amount 1')).toHaveValue('2 lbs')
    expect(screen.getByLabelText('Ingredient 2')).toHaveValue('salt')
    expect(screen.getByText('To finish')).toBeInTheDocument()
    expect(screen.getByLabelText('Step 2')).toHaveValue('Blend.')
    expect(screen.getByText('soup')).toBeInTheDocument()
    expect(
      screen.getByText("We couldn't find the steps on this page."),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Soup Site' })).toHaveAttribute(
      'href',
      'https://soup.example.com/tomato',
    )
  })

  it('saves a new recipe with the edits made', async () => {
    const fetchMock = mockFetch(201, saved)
    const onSaved = jest.fn()
    render(<RecipeForm defaultValues={draft} onSaved={onSaved} />)

    await userEvent.clear(screen.getByLabelText(/Title/))
    await userEvent.type(screen.getByLabelText(/Title/), 'Roasted Tomato Soup')
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove ingredient 1' }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add step' }))
    await userEvent.type(screen.getByLabelText('Step 3'), 'Serve hot.')
    await userEvent.clear(screen.getByLabelText('Calories each'))
    await userEvent.type(screen.getByLabelText('Calories each'), '210')
    await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
    expect(fetchMock.mock.calls[0][0]).toBe('/api/recipe')
    expect(fetchMock.mock.calls[0][1].method).toBe('POST')
    expect(sentBody(fetchMock)).toMatchObject({
      title: 'Roasted Tomato Soup',
      calories: 210,
      ingredients: [{ quantity: '1 tsp', name: 'salt', section: 'To finish' }],
      steps: [
        { text: 'Roast the tomatoes.' },
        { text: 'Blend.' },
        { text: 'Serve hot.' },
      ],
    })
  })

  it('updates a saved recipe', async () => {
    const fetchMock = mockFetch(200, saved)
    render(
      <RecipeForm defaultValues={draft} recipeId={9} onSaved={jest.fn()} />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0][0]).toBe('/api/recipe/9')
    expect(fetchMock.mock.calls[0][1].method).toBe('PUT')
  })

  it('requires a title before saving', async () => {
    const fetchMock = mockFetch(201, saved)
    render(
      <RecipeForm
        defaultValues={{ ...draft, title: '' }}
        onSaved={jest.fn()}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }))

    expect(await screen.findByText('Title is required')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows why the server refused to save', async () => {
    mockFetch(409, {
      error: 'PUBLIC_LIMIT_REACHED',
      message: 'Too many public',
    })
    render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }))

    expect(await screen.findByText('Too many public')).toBeInTheDocument()
  })

  it('turns off making the recipe public once three are public', () => {
    render(
      <WithRecipes publicCount={3}>
        <RecipeForm defaultValues={draft} onSaved={jest.fn()} />
      </WithRecipes>,
    )

    expect(screen.getByRole('switch', { name: 'Public' })).toBeDisabled()
    expect(
      screen.getByText(/You already have 3 public recipes/),
    ).toBeInTheDocument()
  })

  it('still lets an already public recipe stay public', () => {
    render(
      <WithRecipes publicCount={3}>
        <RecipeForm
          defaultValues={{ ...draft, public: true }}
          recipeId={100}
          onSaved={jest.fn()}
        />
      </WithRecipes>,
    )

    const toggle = screen.getByRole('switch', { name: 'Public' })
    expect(toggle).toBeEnabled()
    expect(toggle).toBeChecked()
    expect(within(document.body).getByText(/up to 3/)).toBeInTheDocument()
  })

  describe('its photo', () => {
    it('offers to take a photo on phones, or choose one', () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      expect(photo()).not.toBeInTheDocument()
      expect(button('Take a photo')).toHaveClass('not-pointer-coarse:hidden')
      expect(
        screen.getByLabelText('Take a photo for the recipe'),
      ).toHaveAttribute('capture', 'environment')
      expect(button('Choose a photo')).toBeInTheDocument()
      expect(
        screen.getByRole('group', { name: 'Photo' }),
      ).toHaveAccessibleDescription(
        'Hold your phone sideways for the best fit.',
      )
    })

    it('shows the recipe’s photo, to change or remove', () => {
      render(
        <RecipeForm
          defaultValues={{ ...draft, imageUrl: PHOTO_URL }}
          onSaved={jest.fn()}
        />,
      )

      expect(photo()).toBeInTheDocument()
      expect(button('Change photo')).toBeInTheDocument()
      expect(button('Remove photo')).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Take a photo' }),
      ).not.toBeInTheDocument()
    })

    it('shows a photo as soon as it’s picked, without sending it', async () => {
      const fetchMock = mockFetch(201, saved)
      const onCancel = jest.fn()
      render(
        <RecipeForm
          defaultValues={draft}
          onSaved={jest.fn()}
          onCancel={onCancel}
        />,
      )

      await pickPhoto()

      expect(shrinkPhoto).toHaveBeenCalledWith(expect.any(File), RECIPE_PHOTO)
      expect(photo()).toHaveAttribute('src', PREVIEW)
      expect(
        screen.getByText('Photo ready. It’s added when you save the recipe.'),
      ).toBeInTheDocument()

      await userEvent.click(button('Cancel'))
      expect(onCancel).toHaveBeenCalled()
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('sends the photo on Save, then saves the recipe with it', async () => {
      const fetchMock = mockFetches([201, { url: PHOTO_URL }], [201, saved])
      const onSaved = jest.fn()
      render(<RecipeForm defaultValues={draft} onSaved={onSaved} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
      const [url, upload] = fetchMock.mock.calls[0]
      expect(url).toBe('/api/recipe/photo')
      expect(upload).toMatchObject({
        method: 'POST',
        headers: { 'content-type': 'image/jpeg' },
      })
      // The JPEG's own bytes, not its base64
      expect(upload.body).toBeInstanceOf(Blob)
      expect(upload.body).toMatchObject({ type: 'image/jpeg', size: 4 })
      expect(fetchMock.mock.calls[1][0]).toBe('/api/recipe')
      expect(sentBody(fetchMock, 1)).toMatchObject({ imageUrl: PHOTO_URL })
    })

    it('replaces a saved recipe’s photo', async () => {
      const fetchMock = mockFetches([201, { url: PHOTO_URL }], [200, saved])
      render(
        <RecipeForm
          defaultValues={{
            ...draft,
            imageUrl: 'https://soup.example.com/old.jpg',
          }}
          recipeId={9}
          onSaved={jest.fn()}
        />,
      )

      await pickPhoto()
      expect(photo()).toHaveAttribute('src', PREVIEW)
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
      expect(fetchMock.mock.calls[1][0]).toBe('/api/recipe/9')
      expect(sentBody(fetchMock, 1)).toMatchObject({ imageUrl: PHOTO_URL })
    })

    it('waits for a photo picked to be ready before saving', async () => {
      const finishShrinking = shrinkSlowly()
      const fetchMock = mockFetches([201, { url: PHOTO_URL }], [200, saved])
      const onSaved = jest.fn()
      render(
        <RecipeForm
          defaultValues={{
            ...draft,
            imageUrl: 'https://soup.example.com/old.jpg',
          }}
          recipeId={9}
          onSaved={onSaved}
        />,
      )

      await pickPhoto()
      expect(button('Save recipe')).toBeDisabled()
      await userEvent.click(button('Save recipe'))
      // However the form's sent
      fireEvent.submit(button('Save recipe').closest('form') as HTMLElement)
      await settle()
      expect(fetchMock).not.toHaveBeenCalled()

      await finishShrinking()
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        '/api/recipe/photo',
        '/api/recipe/9',
      ])
      expect(sentBody(fetchMock, 1)).toMatchObject({ imageUrl: PHOTO_URL })
    })

    it('saves nothing once the form’s closed while the photo is sent', async () => {
      let finishUpload: ((response: unknown) => void) | undefined
      const fetchMock = jest
        .fn()
        .mockImplementationOnce(
          () =>
            new Promise(resolve => {
              finishUpload = resolve
            }),
        )
        .mockResolvedValue(reply(201, saved))
      globalThis.fetch = fetchMock
      const onSaved = jest.fn()
      const { unmount } = render(
        <RecipeForm defaultValues={draft} onSaved={onSaved} />,
      )

      await pickPhoto()
      await userEvent.click(button('Save recipe'))
      // As Cancel, Start over and closing the modal do
      unmount()
      finishUpload?.(reply(201, { url: PHOTO_URL }))
      await settle()

      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        '/api/recipe/photo',
      ])
      expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true)
      expect(onSaved).not.toHaveBeenCalled()
    })

    it('still passes on the recipe saved once the form’s closed while it’s sent', async () => {
      let finishSave: ((response: unknown) => void) | undefined
      const fetchMock = jest.fn().mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finishSave = resolve
          }),
      )
      globalThis.fetch = fetchMock
      const onSaved = jest.fn()
      const { unmount } = render(
        <RecipeForm defaultValues={draft} onSaved={onSaved} />,
      )

      await userEvent.click(button('Save recipe'))
      unmount()
      finishSave?.(reply(201, saved))
      await settle()

      // The server saves it even so, so the lists and drafts still need it
      expect(fetchMock.mock.calls[0][1].signal).toBeUndefined()
      expect(onSaved).toHaveBeenCalledWith(saved)
    })

    it('shows it’s saving while the photo is sent', async () => {
      let finishUpload: ((response: unknown) => void) | undefined
      globalThis.fetch = jest.fn(
        () =>
          new Promise(resolve => {
            finishUpload = resolve
          }),
      ) as never
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))

      expect(button('Save recipe')).toHaveAttribute('aria-busy', 'true')
      expect(button('Change photo')).toBeDisabled()
      expect(button('Remove photo')).toBeDisabled()
      finishUpload?.(
        reply(503, { message: 'Photos can’t be added right now.' }),
      )
      expect(await screen.findByRole('alert')).toBeInTheDocument()
    })

    it('keeps the form and the photo when the photo isn’t added', async () => {
      const fetchMock = mockFetches(
        [
          429,
          {
            error: 'PHOTO_LIMIT',
            message: 'You can add up to 20 photos a day. Try again tomorrow.',
          },
        ],
        [201, { url: PHOTO_URL }],
        [201, saved],
      )
      const onSaved = jest.fn()
      render(<RecipeForm defaultValues={draft} onSaved={onSaved} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))

      // Next to the photo, at the top of the form, and scrolled to
      const alert = await within(photoGroup()).findByRole('alert')
      expect(alert).toHaveTextContent(
        'You can add up to 20 photos a day. Try again tomorrow.',
      )
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
        block: 'nearest',
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(onSaved).not.toHaveBeenCalled()
      expect(photo()).toHaveAttribute('src', PREVIEW)
      expect(button('Save recipe')).toBeEnabled()

      // The same photo goes again, without picking it again
      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
      expect(fetchMock.mock.calls[1][0]).toBe('/api/recipe/photo')
    })

    it('drops why the photo wasn’t added once it’s sent, when the recipe then fails', async () => {
      mockFetches(
        [
          429,
          {
            error: 'PHOTO_LIMIT',
            message: 'You can add up to 20 photos a day. Try again tomorrow.',
          },
        ],
        [201, { url: PHOTO_URL }],
        [500, { message: 'The recipe couldn’t be saved. Try again.' }],
      )
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))
      expect(await within(photoGroup()).findByRole('alert')).toBeInTheDocument()
      await userEvent.click(button('Save recipe'))

      expect(
        await screen.findByText('The recipe couldn’t be saved. Try again.'),
      ).toBeInTheDocument()
      expect(within(photoGroup()).queryByRole('alert')).not.toBeInTheDocument()
    })

    it('says when the photo couldn’t be sent at all', async () => {
      globalThis.fetch = jest.fn().mockRejectedValue(new Error('Offline'))
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        "The recipe couldn't be saved. Check your connection.",
      )
      expect(photo()).toHaveAttribute('src', PREVIEW)
    })

    it('sends the photo once, even if the recipe then fails to save', async () => {
      const fetchMock = mockFetches(
        [201, { url: PHOTO_URL }],
        [409, { error: 'PUBLIC_LIMIT_REACHED', message: 'Too many public' }],
        [201, saved],
      )
      const onSaved = jest.fn()
      render(<RecipeForm defaultValues={draft} onSaved={onSaved} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))
      expect(await screen.findByText('Too many public')).toBeInTheDocument()
      // Still the photo as picked, not the kept copy, which would be resized
      // just to show it here
      expect(photo()).toHaveAttribute('src', PREVIEW)
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        '/api/recipe/photo',
        '/api/recipe',
        '/api/recipe',
      ])
      expect(sentBody(fetchMock, 2)).toMatchObject({ imageUrl: PHOTO_URL })
    })

    it('removes the photo, then focuses choosing another', async () => {
      const fetchMock = mockFetch(200, saved)
      render(
        <RecipeForm
          defaultValues={{ ...draft, imageUrl: PHOTO_URL }}
          recipeId={9}
          onSaved={jest.fn()}
        />,
      )

      await userEvent.click(button('Remove photo'))

      expect(photo()).not.toBeInTheDocument()
      expect(button('Choose a photo')).toHaveFocus()
      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(sentBody(fetchMock)).toMatchObject({ imageUrl: '' })
    })

    it('sends nothing for a photo picked, then removed', async () => {
      const fetchMock = mockFetch(201, saved)
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      await userEvent.click(button('Remove photo'))
      await userEvent.click(button('Save recipe'))

      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/recipe'])
      expect(sentBody(fetchMock)).toMatchObject({ imageUrl: '' })
    })

    it('goes back to the saved photo when a new one is removed', async () => {
      const fetchMock = mockFetch(200, saved)
      render(
        <RecipeForm
          defaultValues={{ ...draft, imageUrl: PHOTO_URL }}
          recipeId={9}
          onSaved={jest.fn()}
        />,
      )

      await pickPhoto()
      await userEvent.click(button('Remove photo'))

      expect(photo()).toHaveAttribute(
        'src',
        expect.stringContaining(encodeURIComponent(PHOTO_URL)),
      )
      expect(button('Change photo')).toHaveFocus()

      // Then the saved photo itself
      await userEvent.click(button('Remove photo'))
      expect(photo()).not.toBeInTheDocument()
      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        '/api/recipe/9',
      ])
      expect(sentBody(fetchMock)).toMatchObject({ imageUrl: '' })
    })

    it('drops why a photo wasn’t added once it’s changed or removed', async () => {
      mockFetch(400, {
        error: 'INVALID_PHOTO',
        message: 'That photo couldn’t be read. Try another.',
      })
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      await userEvent.click(button('Save recipe'))
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That photo couldn’t be read. Try another.',
      )
      await pickPhoto()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()

      await userEvent.click(button('Save recipe'))
      expect(await screen.findByRole('alert')).toBeInTheDocument()
      await userEvent.click(button('Remove photo'))
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('keeps focus on the photo once one is taken', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      // Take a photo goes once there's a photo
      button('Take a photo').focus()
      changePhoto('Take a photo for the recipe')

      await waitFor(() => expect(button('Change photo')).toHaveFocus())
    })

    it('keeps focus on the photo once one is taken where a tap focuses no button', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      // As Safari leaves it: on the form, where it starts
      expect(
        screen.getByRole('group', { name: 'Recipe details' }),
      ).toHaveFocus()
      changePhoto('Take a photo for the recipe')

      await waitFor(() => expect(button('Change photo')).toHaveFocus())
    })

    it('leaves focus where it was moved while a photo was got ready', async () => {
      const finishShrinking = shrinkSlowly()
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      changePhoto('Choose a photo for the recipe')
      screen.getByRole('textbox', { name: /Title/ }).focus()
      await finishShrinking()

      expect(screen.getByRole('textbox', { name: /Title/ })).toHaveFocus()
    })

    it('keeps focus on the photo while one is got ready', async () => {
      const finishShrinking = shrinkSlowly()
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      // It's turned off meanwhile, so browsers drop its focus, which jsdom
      // doesn't do for a button that's turned off
      button('Choose a photo').focus()
      button('Choose a photo').blur()
      changePhoto('Choose a photo for the recipe')
      expect(button('Choose a photo')).toBeDisabled()
      await finishShrinking()

      expect(button('Change photo')).toHaveFocus()
    })

    it('says when each photo picked is ready', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      const status = screen.getByText(
        'Photo ready. It’s added when you save the recipe.',
      )
      const finishShrinking = shrinkSlowly()
      await pickPhoto()
      expect(status).toHaveTextContent('Getting the photo ready…')
      await finishShrinking()

      expect(status).toHaveTextContent(
        'Photo ready. It’s added when you save the recipe.',
      )
    })

    it('doesn’t say a photo’s ready when the next one can’t be opened', async () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()
      const status = screen.getByText(
        'Photo ready. It’s added when you save the recipe.',
      )
      jest
        .mocked(shrinkPhoto)
        .mockRejectedValueOnce(
          new PhotoError(
            'That photo couldn’t be opened. Try a JPEG or PNG photo.',
          ),
        )
      await pickPhoto()

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That photo couldn’t be opened. Try a JPEG or PNG photo.',
      )
      expect(status).toBeEmptyDOMElement()
      // The photo picked before stays
      expect(photo()).toHaveAttribute('src', PREVIEW)
    })

    it('says when a photo can’t be opened', async () => {
      jest
        .mocked(shrinkPhoto)
        .mockRejectedValue(
          new PhotoError(
            'That photo couldn’t be opened. Try a JPEG or PNG photo.',
          ),
        )
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      await pickPhoto()

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That photo couldn’t be opened. Try a JPEG or PNG photo.',
      )
      expect(photo()).not.toBeInTheDocument()
    })
  })

  describe('the photos it was read from', () => {
    // As photo import made them: 1568 px, and allowed to be bigger than a
    // recipe's photo. Six and nine bytes, to tell them apart once sent on.
    const READ: ShrunkPhoto[] = [
      {
        type: 'image/jpeg',
        data: '/9j/AAAA',
        preview: 'data:image/jpeg;base64,/9j/AAAA',
      },
      {
        type: 'image/jpeg',
        data: '/9j/BBBBBBBB',
        preview: 'data:image/jpeg;base64,/9j/BBBBBBBB',
      },
    ]

    it('offers them for the recipe’s photo, without choosing one', async () => {
      const fetchMock = mockFetch(201, saved)
      render(
        <RecipeForm
          defaultValues={draft}
          photosRead={READ}
          onSaved={jest.fn()}
        />,
      )

      const thumbnails = within(offer() as HTMLElement)
      expect(thumbnails.getAllByRole('button')).toHaveLength(2)
      // Named by the photo's alt text, as the photo is all the button holds
      expect(
        thumbnails.getByRole('button', { name: 'Use photo 1' }),
      ).toContainElement(screen.getByRole('img', { name: 'Use photo 1' }))
      expect(screen.getByRole('img', { name: 'Use photo 2' })).toHaveAttribute(
        'src',
        READ[1].preview,
      )
      // Most are pages of text
      expect(photo()).not.toBeInTheDocument()
      expect(button('Choose a photo')).toBeInTheDocument()

      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/recipe'])
      expect(sentBody(fetchMock)).toMatchObject({ imageUrl: '' })
    })

    it('offers nothing for a recipe that wasn’t read from photos', () => {
      render(<RecipeForm defaultValues={draft} onSaved={jest.fn()} />)

      expect(offer()).not.toBeInTheDocument()
    })

    it('makes the one chosen the recipe’s photo, shrunk as one picked is', async () => {
      const fetchMock = mockFetches([201, { url: PHOTO_URL }], [201, saved])
      const onSaved = jest.fn()
      render(
        <RecipeForm
          defaultValues={draft}
          photosRead={READ}
          onSaved={onSaved}
        />,
      )

      await userEvent.click(button('Use photo 2'))

      // Made to fit a recipe's photo, from the photo's own bytes
      expect(shrinkPhoto).toHaveBeenCalledTimes(1)
      expect(shrinkPhoto).toHaveBeenCalledWith(expect.any(Blob), RECIPE_PHOTO)
      expect(jest.mocked(shrinkPhoto).mock.calls[0][0]).toMatchObject({
        type: 'image/jpeg',
        size: 9,
      })
      expect(photo()).toHaveAttribute('src', PREVIEW)
      expect(
        screen.getByText('Photo ready. It’s added when you save the recipe.'),
      ).toBeInTheDocument()
      expect(button('Change photo')).toHaveFocus()
      expect(button('Remove photo')).toBeInTheDocument()
      expect(offer()).not.toBeInTheDocument()
      // Only sent once the recipe's saved
      expect(fetchMock).not.toHaveBeenCalled()

      await userEvent.click(button('Save recipe'))
      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        '/api/recipe/photo',
        '/api/recipe',
      ])
      expect(sentBody(fetchMock, 1)).toMatchObject({ imageUrl: PHOTO_URL })
    })

    it('waits while the one chosen is got ready', async () => {
      const finishShrinking = shrinkSlowly()
      render(
        <RecipeForm
          defaultValues={draft}
          photosRead={READ}
          onSaved={jest.fn()}
        />,
      )

      await userEvent.click(button('Use photo 1'))

      expect(button('Use photo 1')).toBeDisabled()
      expect(button('Use photo 2')).toBeDisabled()
      expect(button('Save recipe')).toBeDisabled()
      expect(screen.getByText('Getting the photo ready…')).toBeInTheDocument()
      await finishShrinking()

      expect(photo()).toHaveAttribute('src', PREVIEW)
      expect(button('Change photo')).toHaveFocus()
    })

    it('offers them again once the photo picked is removed', async () => {
      render(
        <RecipeForm
          defaultValues={draft}
          photosRead={READ}
          onSaved={jest.fn()}
        />,
      )

      await pickPhoto()
      expect(offer()).not.toBeInTheDocument()
      await userEvent.click(button('Remove photo'))

      expect(button('Use photo 1')).toBeInTheDocument()
      expect(button('Choose a photo')).toHaveFocus()
    })

    it('offers them once the recipe’s own photo is removed', async () => {
      render(
        <RecipeForm
          defaultValues={{ ...draft, imageUrl: PHOTO_URL }}
          photosRead={READ}
          onSaved={jest.fn()}
        />,
      )

      expect(offer()).not.toBeInTheDocument()
      await userEvent.click(button('Remove photo'))

      expect(button('Use photo 2')).toBeInTheDocument()
      expect(button('Choose a photo')).toHaveFocus()
    })

    it('says when the one chosen can’t be opened, and keeps offering them', async () => {
      jest
        .mocked(shrinkPhoto)
        .mockRejectedValue(
          new PhotoError(
            'That photo couldn’t be opened. Try a JPEG or PNG photo.',
          ),
        )
      render(
        <RecipeForm
          defaultValues={draft}
          photosRead={READ}
          onSaved={jest.fn()}
        />,
      )

      await userEvent.click(button('Use photo 1'))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That photo couldn’t be opened. Try a JPEG or PNG photo.',
      )
      expect(photo()).not.toBeInTheDocument()
      expect(button('Use photo 1')).toBeEnabled()
    })
  })
})
