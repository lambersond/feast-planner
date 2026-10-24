import 'server-only'
import prisma from '@/lib/prisma'

/** A browser to notify, as its push service knows it. */
export type PushDeviceRow = {
  endpoint: string
  p256dh: string
  auth: string
}

/** A browser's subscription, as it sends it to be saved. */
export type NewPushDevice = {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

// Saving someone's devices takes this lock, with their id, in turn, so
// devices saved at once can't all keep more than the limit
const SAVE_LOCK = 6_120_887

/**
 * Saves a device for someone, in place of any with its endpoint, even
 * another person's: someone else signed in on a shared browser. It counts
 * as their newest, and only their `keep` newest stay.
 */
export function saveDevice(
  userId: number,
  { endpoint, keys: { p256dh, auth } }: NewPushDevice,
  keep: number,
) {
  return prisma.$transaction(async tx => {
    // $queryRaw can't read the lock function's empty result
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SAVE_LOCK}::int, ${userId}::int)`
    await tx.pushDevice.upsert({
      where: { endpoint },
      create: { userId, endpoint, p256dh, auth },
      update: { userId, p256dh, auth, createdAt: new Date() },
      select: { id: true },
    })

    const older = await tx.pushDevice.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: keep,
      select: { id: true },
    })
    if (older.length > 0) {
      await tx.pushDevice.deleteMany({
        where: { id: { in: older.map(device => device.id) } },
      })
    }
  })
}

/** Forgets one of someone's devices, if it's theirs. */
export async function forgetDevice(userId: number, endpoint: string) {
  await prisma.pushDevice.deleteMany({ where: { userId, endpoint } })
}

/** The devices of these people. */
export function findDevices(userIds: number[]): Promise<PushDeviceRow[]> {
  return prisma.pushDevice.findMany({
    where: { userId: { in: userIds } },
    select: { endpoint: true, p256dh: true, auth: true },
  })
}

/** Forgets a device its push service no longer knows, whoever's it is. */
export async function deleteDevice(endpoint: string) {
  await prisma.pushDevice.deleteMany({ where: { endpoint } })
}
