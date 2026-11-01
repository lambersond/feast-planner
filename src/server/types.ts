import type { Prisma } from '@prisma/client'

/** Where data is read and written: the database, or a transaction in it. */
export type Db = Prisma.TransactionClient
