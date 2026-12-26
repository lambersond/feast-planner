/** @jest-environment node */
import { Prisma, type PrismaClient } from '@prisma/client'
import { mockDeep, mockReset } from 'jest-mock-extended'
import { TIER_CHANGE_MS, TIER_LOCK } from './constants'
import {
  changeTier,
  forgetCustomer,
  keepCustomer,
  setTier,
  supporterFor,
} from './support-repository'
import prismaClient from '@/lib/prisma'

jest.mock('server-only', () => ({}))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>
// A transaction in the database, told apart from the database itself
const tx = mockDeep<PrismaClient>()

const CUSTOMER = 'cus_test1'

// The SQL a raw query ran, with ? for each value, and the values, as the
// database gets them: any piece of SQL among the values is written in, as
// Prisma writes it in
function ranSql(raw: { mock: { calls: unknown[][] } }, call = 0) {
  const [strings, ...values] = raw.mock.calls[call] as [
    TemplateStringsArray,
    ...unknown[],
  ]
  const query = Prisma.sql(strings, ...values)
  return {
    sql: query.sql.replaceAll(/\s+/g, ' ').trim(),
    values: query.values,
  }
}

beforeEach(() => {
  mockReset(prisma)
  mockReset(tx)
})

describe('server/support/support-repository', () => {
  it('reads only what Stripe needs of the person, and their tier', async () => {
    const row = {
      email: 'sam@example.com',
      name: 'Sam',
      stripeCustomerId: CUSTOMER,
      supportTier: 'TASTY',
    } as const
    prisma.user.findUnique.mockResolvedValue(row as never)

    await expect(supporterFor(1)).resolves.toEqual(row)

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      select: {
        email: true,
        name: true,
        stripeCustomerId: true,
        supportTier: true,
      },
    })
  })

  it('finds no one for an account that’s gone', async () => {
    // eslint-disable-next-line unicorn/no-null -- what Prisma finds when there's no one
    prisma.user.findUnique.mockResolvedValue(null)

    await expect(supporterFor(1)).resolves.toBeUndefined()
  })

  it('keeps a new customer for someone without one yet, saying it was kept', async () => {
    prisma.$executeRaw.mockResolvedValue(1)

    await expect(keepCustomer(1, CUSTOMER)).resolves.toBe(true)

    const { sql, values } = ranSql(prisma.$executeRaw)
    expect(sql).toBe(
      'UPDATE "User" SET "stripeCustomerId" = ? WHERE "id" = ? AND "stripeCustomerId" IS NULL',
    )
    expect(values).toEqual([CUSTOMER, 1])
  })

  it('says a customer wasn’t kept for someone who has one already, as from another tab', async () => {
    prisma.$executeRaw.mockResolvedValue(0)

    await expect(keepCustomer(1, CUSTOMER)).resolves.toBe(false)
  })

  it('changes a customer’s tier in a transaction, in turn with other changes to it', async () => {
    prisma.$transaction.mockImplementation((async (
      change: (db: typeof tx) => unknown,
    ) => change(tx)) as never)
    const change = jest.fn().mockResolvedValue('changed')

    await expect(changeTier(CUSTOMER, change)).resolves.toBe('changed')

    // Long enough to wait its turn and for Stripe
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      timeout: TIER_CHANGE_MS,
    })
    expect(ranSql(tx.$executeRaw)).toEqual({
      sql: 'SELECT pg_advisory_xact_lock(?::int, hashtext(?))',
      values: [TIER_LOCK, CUSTOMER],
    })
    expect(change).toHaveBeenCalledWith(tx)
    expect(tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      change.mock.invocationCallOrder[0],
    )
  })

  it('sets the tier of whoever the customer is, as the database’s tier', async () => {
    await setTier(CUSTOMER, 'CHEFS_KISS')

    const { sql, values } = ranSql(prisma.$executeRaw)
    expect(sql).toBe(
      'UPDATE "User" SET "supportTier" = ?::"SupportTier" WHERE "stripeCustomerId" = ?',
    )
    expect(values).toEqual(['CHEFS_KISS', CUSTOMER])
  })

  it('empties the tier of whoever the customer is, for no tier', async () => {
    await setTier(CUSTOMER, undefined)

    const { sql, values } = ranSql(prisma.$executeRaw)
    expect(sql).toBe(
      'UPDATE "User" SET "supportTier" = NULL WHERE "stripeCustomerId" = ?',
    )
    expect(values).toEqual([CUSTOMER])
  })

  it('sets the tier in the transaction it’s given', async () => {
    await setTier(CUSTOMER, 'TASTY', tx)

    expect(ranSql(tx.$executeRaw).values).toEqual(['TASTY', CUSTOMER])
    expect(prisma.$executeRaw).not.toHaveBeenCalled()
  })

  it('forgets a deleted customer and its tier, for whoever it was', async () => {
    await forgetCustomer(CUSTOMER)

    const { sql, values } = ranSql(prisma.$executeRaw)
    expect(sql).toBe(
      'UPDATE "User" SET "stripeCustomerId" = NULL, "supportTier" = NULL WHERE "stripeCustomerId" = ?',
    )
    expect(values).toEqual([CUSTOMER])
  })
})
