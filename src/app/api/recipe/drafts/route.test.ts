/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { DELETE, GET as GET_DRAFT } from './[id]/route'
import { GET } from './route'
import { draftService } from '@/server/recipe-draft'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/recipe-draft', () => ({
  draftService: {
    listDrafts: jest.fn(),
    getDraft: jest.fn(),
    deleteDraft: jest.fn(),
  },
}))

const service = jest.mocked(draftService)
// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const request = (method = 'GET') =>
  new NextRequest('http://localhost/api/recipe/drafts', { method })
const context = (id: string) => ({ params: Promise.resolve({ id }) })

const DRAFT = {
  id: 9,
  recipe: { title: 'Tomato Soup' },
  warnings: ['We couldn’t find the steps.'],
  found: true,
}

beforeEach(() => signIn(7))

describe('app/api/recipe/drafts', () => {
  it('lists someone’s drafts', async () => {
    service.listDrafts.mockResolvedValue([{ id: 9 }] as never)

    const response = await GET(request(), {} as never)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ drafts: [{ id: 9 }] })
    expect(service.listDrafts).toHaveBeenCalledWith(7)
  })

  it('opens a draft to finish', async () => {
    service.getDraft.mockResolvedValue(DRAFT as never)

    const response = await GET_DRAFT(request(), context('9'))

    await expect(response.json()).resolves.toEqual(DRAFT)
    expect(service.getDraft).toHaveBeenCalledWith(7, 9)
  })

  it.each(['abc', '0'])('can’t find a draft numbered %s', async id => {
    const response = await GET_DRAFT(request(), context(id))

    expect(response.status).toBe(404)
    expect(service.getDraft).not.toHaveBeenCalled()
  })

  it('can’t open someone else’s draft', async () => {
    service.getDraft.mockImplementation(async () => {})

    const response = await GET_DRAFT(request(), context('9'))

    expect(response.status).toBe(404)
  })

  it('deletes a draft', async () => {
    service.deleteDraft.mockResolvedValue(true)

    const response = await DELETE(request('DELETE'), context('9'))

    expect(response.status).toBe(204)
    expect(service.deleteDraft).toHaveBeenCalledWith(7, 9)

    service.deleteDraft.mockResolvedValue(false)
    const missing = await DELETE(request('DELETE'), context('9'))
    expect(missing.status).toBe(404)
  })

  it('needs someone signed in', async () => {
    signIn()

    const response = await GET(request(), {} as never)

    expect(response.status).toBe(401)
    expect(service.listDrafts).not.toHaveBeenCalled()
  })
})
