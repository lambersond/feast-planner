import { Prisma } from '@prisma/client'

/** Whether a write failed because a row like it, which must be unique, is there. */
export const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002'

/**
 * Whether a write failed because the row would break the database's check
 * named `check`. Prisma gives no code of its own for that, only Postgres's
 * message.
 */
export const breaksCheck = (error: unknown, check: string) =>
  error instanceof Prisma.PrismaClientUnknownRequestError &&
  error.message.includes(`violates check constraint "${check}"`)
