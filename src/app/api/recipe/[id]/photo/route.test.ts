/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { PUT } from './route'
import { recipeService } from '@/server/recipe'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/recipe', () => ({
  recipeService: { setRecipePhoto: jest.fn() },
}))

const service = jest.mocked(recipeService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const PHOTO =
  'https://abc123.public.blob.vercel-storage.com/recipe-photos/photo-Xy7Qe2.jpg'

const recipe = {
  id: 5,
  authorId: 1,
  title: 'Soup',
  description: '',
  sourceUrl: '',
  sourceName: '',
  imageUrl: PHOTO,
  prepTime: 0,
  cookTime: 0,
  totalTime: 0,
  servings: 0,
  calories: 0,
  tags: [],
  ingredients: [],
  steps: [],
  public: false,
}

// As the recipe page sends it: the photo's address, as JSON
const put = (body: unknown, id = '5') =>
  PUT(
    new NextRequest(`http://localhost/api/recipe/${id}/photo`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  )

beforeEach(() => {
  signIn(1)
})

describe('PUT /api/recipe/[id]/photo', () => {
  it('puts the photo on the recipe and gives the recipe', async () => {
    service.setRecipePhoto.mockResolvedValue(recipe)

    const response = await put({ url: PHOTO })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(recipe)
    expect(service.setRecipePhoto).toHaveBeenCalledWith(1, 5, PHOTO)
  })

  it('needs someone signed in', async () => {
    signIn()

    const response = await put({ url: PHOTO })

    expect(response.status).toBe(401)
    expect(service.setRecipePhoto).not.toHaveBeenCalled()
  })

  it.each(['abc', '0', '1.5'])('treats the id %p as not found', async id => {
    const response = await put({ url: PHOTO }, id)

    expect(response.status).toBe(404)
    expect(service.setRecipePhoto).not.toHaveBeenCalled()
  })

  it.each([
    ['no address', {}],
    ['an empty address', { url: ' ' }],
    ['something other than JSON', 'url=photo.jpg'],
  ])('turns away %s', async (_, body) => {
    const response = await put(body)

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: 'INVALID_PHOTO',
    })
    expect(service.setRecipePhoto).not.toHaveBeenCalled()
  })

  it('says someone else’s recipe isn’t found', async () => {
    service.setRecipePhoto.mockResolvedValue({
      error: 'NOT_FOUND',
      message: "That recipe doesn't exist or isn't yours.",
    })

    const response = await put({ url: PHOTO })

    expect(response.status).toBe(404)
  })

  it('says a recipe someone can see but can’t change is forbidden', async () => {
    service.setRecipePhoto.mockResolvedValue({
      error: 'NOT_ALLOWED',
      message:
        'Only whoever made this recipe, or someone in their household, can change it.',
    })

    const response = await put({ url: PHOTO })

    expect(response.status).toBe(403)
  })

  it('says why a photo that can’t go on the recipe was turned away', async () => {
    const refused = {
      error: 'PHOTO_REFUSED' as const,
      message: 'That photo can’t be added to this recipe. Try adding it again.',
    }
    service.setRecipePhoto.mockResolvedValue(refused)

    const response = await put({ url: PHOTO })

    expect(response.status).toBe(422)
    await expect(response.json()).resolves.toEqual(refused)
  })
})
