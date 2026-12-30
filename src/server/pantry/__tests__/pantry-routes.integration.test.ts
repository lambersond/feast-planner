/** @jest-environment node */
import { generateText } from 'ai'
import { mockDeep, mockReset } from 'jest-mock-extended'
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { PATCH as changeItem } from '@/app/api/pantry/items/[id]/route'
import { POST } from '@/app/api/pantry/items/route'
import { POST as readReceipt } from '@/app/api/pantry/receipt/route'
import { GET } from '@/app/api/pantry/route'
import prismaClient from '@/lib/prisma'
import type { PrismaClient } from '@prisma/client'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))
// The real SDK is an ES module and would call the AI Gateway
jest.mock('ai', () => ({
  generateText: jest.fn(),
  Output: { object: jest.fn(options => ({ name: 'object', ...options })) },
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const ALEX = 7
const HOUSEHOLD = 40
const day = (date: string) => new Date(`${date}T00:00:00.000Z`)

type Row = {
  id: number
  name: string
  seenOn: Date
  always: boolean
  storedOn: Date
}

// Alex's household's pantry, as the database keeps it. How names are
// keyed and merged, and the pantry sorted, is tested with the service.
let rows: Row[]

beforeEach(() => {
  mockReset(prisma)
  jest.mocked(getToken).mockResolvedValue({ id: ALEX } as never)
  prisma.householdMember.findUnique.mockResolvedValue({
    householdId: HOUSEHOLD,
  } as never)
  prisma.$transaction.mockImplementation((async (
    change: (tx: typeof prisma) => unknown,
  ) => change(prisma)) as never)
  rows = [
    {
      id: 1,
      name: 'Rice',
      seenOn: day('2026-12-01'),
      always: false,
      storedOn: day('2026-11-30'),
    },
  ]
  prisma.pantryItem.findMany.mockImplementation((async () =>
    rows.map(row => ({ ...row }))) as never)
  prisma.pantryItem.createMany.mockImplementation((async ({
    data,
  }: {
    data: Omit<Row, 'id'>[]
  }) => {
    for (const { name, seenOn, always, storedOn } of data) {
      rows.push({ id: rows.length + 1, name, seenOn, always, storedOn })
    }
    return { count: data.length }
  }) as never)
  prisma.plannedMeal.findMany.mockResolvedValue([])
})

afterEach(() => {
  delete process.env.RECIPE_PHOTO_MODEL
})

describe('pantry routes', () => {
  it('reads the household’s pantry, each thing with the key and match the list pairs it by', async () => {
    const response = await GET(
      new NextRequest('http://localhost/api/pantry?today=2026-12-26'),
      {},
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      items: [
        {
          id: 1,
          name: 'Rice',
          key: 'rice',
          match: 'rice',
          seenOn: '2026-12-01',
          always: false,
          storedOn: '2026-11-30',
        },
      ],
      scope: 'household',
    })
  })

  it('says which meals cooked since something was seen used it', async () => {
    prisma.plannedMeal.findMany.mockResolvedValue([
      {
        id: 5,
        date: day('2026-12-22'),
        cookedOn: day('2026-12-22'),
        recipe: {
          title: 'Cumin rice',
          ingredients: [{ quantity: '1 cup', name: 'rice' }],
        },
      },
    ] as never)

    const response = await GET(
      new NextRequest('http://localhost/api/pantry?today=2026-12-26'),
      {},
    )

    await expect(response.json()).resolves.toMatchObject({
      items: [
        {
          name: 'Rice',
          usedIn: [{ title: 'Cumin rice', day: '2026-12-22' }],
        },
      ],
    })
  })

  it('adds to it, saying what was added', async () => {
    const response = await POST(
      new NextRequest('http://localhost/api/pantry/items', {
        method: 'POST',
        body: JSON.stringify({ names: ['Salt'], seenOn: '2026-12-26' }),
        headers: { 'sec-fetch-site': 'same-origin' },
      }),
      {},
    )

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({
      items: [
        {
          id: 1,
          name: 'Rice',
          key: 'rice',
          match: 'rice',
          seenOn: '2026-12-01',
          always: false,
          storedOn: '2026-11-30',
        },
        {
          id: 2,
          name: 'Salt',
          key: 'salt',
          match: 'salt',
          seenOn: '2026-12-26',
          always: false,
          storedOn: '2026-12-26',
        },
      ],
      added: ['Salt'],
      already: [],
      scope: 'household',
    })
  })

  it('sets the dates of something in it, in one write', async () => {
    prisma.pantryItem.updateMany.mockResolvedValue({ count: 1 })

    const response = await changeItem(
      new NextRequest('http://localhost/api/pantry/items/1', {
        method: 'PATCH',
        body: JSON.stringify({
          storedOn: '2026-11-30',
          expiresOn: '2027-01-03',
        }),
        headers: { 'sec-fetch-site': 'same-origin' },
      }),
      { params: Promise.resolve({ id: '1' }) },
    )

    expect(response.status).toBe(204)
    expect(prisma.pantryItem.updateMany).toHaveBeenCalledTimes(1)
    expect(prisma.pantryItem.updateMany).toHaveBeenCalledWith({
      where: { householdId: HOUSEHOLD, id: 1 },
      data: { storedOn: day('2026-11-30'), expiresOn: day('2027-01-03') },
    })
  })

  it('reads the food on a receipt, counting the read for the person', async () => {
    process.env.RECIPE_PHOTO_MODEL = 'anthropic/claude-sonnet-5.5'
    prisma.aiPageRead.count.mockResolvedValue(0)
    jest.mocked(generateText).mockResolvedValue({
      output: {
        isReceipt: true,
        items: [
          { name: 'GV whole milk', unsure: false },
          { name: 'Leeks', unsure: true },
          { name: 'Total $24.99', unsure: false },
        ],
      },
    } as never)

    const response = await readReceipt(
      new NextRequest('http://localhost/api/pantry/receipt', {
        method: 'POST',
        body: JSON.stringify({
          photos: [{ type: 'image/jpeg', data: '/9j/4AAQSkZJRg' }],
        }),
        headers: { 'sec-fetch-site': 'same-origin' },
      }),
      {},
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      items: [
        { name: 'GV whole milk', unsure: false },
        { name: 'Leeks', unsure: true },
      ],
      more: false,
    })
    expect(prisma.aiPageRead.create).toHaveBeenCalledTimes(1)
    expect(prisma.aiPageRead.create).toHaveBeenCalledWith({
      data: { userId: ALEX, kind: 'READ' },
      select: { id: true },
    })
  })
})
