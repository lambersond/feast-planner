import 'server-only'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import {
  changeHousehold,
  findMembership,
  readHousehold,
} from '../household/household-repository'
import { firstName } from '../household/member-name'
import * as repository from './plan-notice-repository'
import { PLAN_NOTICE_LIMITS as LIMITS } from '@/constants'
import {
  dateKeySchema,
  mealSlotSchema,
  type PlannedMeal,
} from '@/schemas/meal-plan-schema'
import { pushService } from '@/server/push'
import { compareMealTimes } from '@/utils/meal-schedule'
import { planNoticeText, planNoticeUrl } from '@/utils/plan-notice'
import type { PlanScope } from '../household/plan-scope'
import type {
  PlanNoticeMeal,
  PlanNoticeView,
  PushMessage,
} from '@/schemas/household-schema'

/** A household's meal plan, as someone in it planned on it. */
export type HouseholdPlan = Extract<PlanScope, { name: 'household' }>

// What a notice keeps of each dish, as it was written
const storedMealsSchema = z.array(
  z.object({ date: dateKeySchema, slot: mealSlotSchema, title: z.string() }),
)

const MINUTE_MS = 60_000
const DAY_MS = 86_400_000

// The service worker tags notifications by title, so a newer one about the
// plan replaces the older on a phone rather than piling up beside it
const PUSH_TITLE = 'Household meal plan'

/** The oldest a notice can have changed and still be kept. */
const keptSince = (now: Date) =>
  new Date(now.getTime() - LIMITS.keptDays * DAY_MS)

/** The oldest a notice can have changed and still take more dishes. */
const mergeSince = (now: Date) =>
  new Date(now.getTime() - LIMITS.mergeMinutes * MINUTE_MS)

/** A notice's dishes as stored, or none when they can't be read. */
function storedMeals(meals: Prisma.JsonValue): PlanNoticeMeal[] {
  const parsed = storedMealsSchema.safeParse(meals)
  return parsed.success ? parsed.data : []
}

// A dish is the same when it's at the same meal with the same name
const dishKey = ({ date, slot, title }: PlanNoticeMeal) =>
  `${date} ${slot} ${title}`

/**
 * A notice's dishes with more added, none twice, up to the most it holds,
 * earliest first and then breakfast, lunch and dinner. Past that, the rest
 * aren't added, though they're still planned.
 */
function withDishes(had: PlanNoticeMeal[], adding: PlanNoticeMeal[]) {
  const keys = new Set(had.map(dish => dishKey(dish)))
  const dishes = [...had]
  for (const dish of adding) {
    if (dishes.length >= LIMITS.dishes) break
    if (keys.has(dishKey(dish))) continue
    keys.add(dishKey(dish))
    dishes.push(dish)
  }
  return dishes.toSorted(compareMealTimes)
}

/** The dishes the meals added are, by their recipes' titles. */
async function dishesOf(added: PlannedMeal[], db: repository.Db) {
  const titles = await repository.findRecipeTitles(
    [...new Set(added.map(meal => meal.recipeId))],
    db,
  )
  const dishes = added.flatMap(({ recipeId, date, slot }) => {
    const title = titles.get(recipeId)
    // A recipe deleted since takes its meals off the plan with it
    return title === undefined ? [] : [{ date, slot, title }]
  })
  return withDishes([], dishes)
}

/** Someone told about dishes, and what their notice now holds. */
type Told = { userId: number; from: string; meals: PlanNoticeMeal[] }

/**
 * Adds dishes to a notice the member hasn't seen, or, when they've seen it
 * since it was read, makes a new one of them, so none are added to what
 * was seen. Undefined when the notice already had every dish, so nothing
 * changed.
 */
async function addTo(
  latest: { id: number; meals: Prisma.JsonValue },
  notice: repository.NewPlanNotice,
  now: Date,
  db: repository.Db,
): Promise<Told | undefined> {
  const { userId, actorName, meals } = notice
  const had = storedMeals(latest.meals)
  const merged = withDishes(had, meals)
  if (merged.length === had.length) return undefined

  if (await repository.updateUnseenMeals(latest.id, merged, now, db)) {
    return { userId, from: actorName, meals: merged }
  }
  await repository.createNotice(notice, now, db)
  return { userId, from: actorName, meals }
}

/**
 * Tells one member about dishes someone planned: adds them to the
 * planner's newest notice to them, when they haven't seen it and it changed
 * within the hour, or makes a new one. Then deletes the member's oldest
 * notices, past those they keep. Undefined when the notice already had
 * every dish, so nothing changed.
 */
async function tellMember(
  notice: repository.NewPlanNotice,
  now: Date,
  db: repository.Db,
): Promise<Told | undefined> {
  const { userId, householdId, actorId, actorName, meals } = notice
  const latest = await repository.findLatestFrom(
    userId,
    householdId,
    actorId,
    db,
  )
  const mergeable =
    latest && !latest.seenAt && latest.updatedAt >= mergeSince(now)

  let told: Told | undefined
  if (mergeable) {
    told = await addTo(latest, notice, now, db)
  } else {
    await repository.createNotice(notice, now, db)
    told = { userId, from: actorName, meals }
  }
  await repository.deleteOldNotices(userId, keptSince(now), LIMITS.kept, db)
  return told
}

/**
 * Writes the notices about dishes someone added to their household's plan,
 * for each of its members now but them who are told, in turn with changes
 * to the household, so nobody who has just left is told. Nobody is told
 * when the planner left it meanwhile, as their recipes went with them.
 *
 * They're written as changed when the household's turn comes, at `at` or
 * the database's time then, not before: a bell reads notices in turn too,
 * with the time it read them by the same clock, so one changed after it
 * read them is changed after that time, and stays new when what it showed
 * is marked seen.
 */
function writeNotices(plan: HouseholdPlan, added: PlannedMeal[], at?: Date) {
  const { householdId, userId: actorId } = plan
  return changeHousehold(householdId, async db => {
    const now = at ?? (await repository.readClock(db))
    const members = await repository.findMembers(householdId, db)
    const planner = members.find(member => member.userId === actorId)
    const others = members.filter(
      member => member.userId !== actorId && member.user.planNotices,
    )
    if (!planner || others.length === 0) return []

    const meals = await dishesOf(added, db)
    if (meals.length === 0) return []

    const actorName = firstName(planner.user)
    const told: Told[] = []
    for (const { userId } of others) {
      const notice = { userId, householdId, actorId, actorName, meals }
      const changed = await tellMember(notice, now, db)
      if (changed) told.push(changed)
    }
    return told
  })
}

/** The push notification for a notice: what it says, without relative days. */
const pushMessage = ({ from, meals }: Told): PushMessage => ({
  title: PUSH_TITLE,
  body: planNoticeText({ from, meals }),
  url: planNoticeUrl(meals),
})

// Prisma's messages can quote what was written, which names people and
// their dishes, so only the kind of failure is logged
function reason(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) return error.code
  return error instanceof Error ? error.name : typeof error
}

/**
 * Tells the household's other members about the meals someone added to its
 * plan: a notice in each one's bell, unless they've turned that off, and a
 * push notification to their devices saying all their notice now does.
 * Run after the response, so planning never waits on it, and a failure is
 * only logged. `at` is the time to write them at, for tests.
 */
export async function tellHousehold(
  plan: HouseholdPlan,
  added: PlannedMeal[],
  at?: Date,
) {
  if (added.length === 0) return
  try {
    const told = await writeNotices(plan, added, at)
    if (!pushService.pushConfigured()) return
    // One at a time, each with what that member's notice says
    for (const notice of told) {
      await pushService.notify([notice.userId], pushMessage(notice))
    }
  } catch (error) {
    console.error('Telling the household about a plan failed:', reason(error))
  }
}

function toView(row: repository.PlanNoticeRow): PlanNoticeView {
  const meals = storedMeals(row.meals)
  return {
    id: row.id,
    from: row.actorName,
    meals,
    url: planNoticeUrl(meals),
    updatedAt: row.updatedAt.toISOString(),
    seen: row.seenAt !== null,
  }
}

/**
 * Someone's notices about a household they're in, newest first, from the
 * last two weeks, after deleting their older ones, and when they were read.
 */
async function readNotices(
  userId: number,
  householdId: number | undefined,
  now: Date,
  db?: repository.Db,
) {
  const since = keptSince(now)
  await repository.deleteOldNotices(userId, since, LIMITS.kept, db)
  const rows =
    householdId === undefined
      ? []
      : await repository.findNotices(
          userId,
          householdId,
          since,
          LIMITS.kept,
          db,
        )
  const notices = rows
    .map(row => toView(row))
    .filter(notice => notice.meals.length > 0)
  return { notices, noticesAt: now.toISOString() }
}

/**
 * Someone's notices about the household they're in, newest first, from the
 * last two weeks, whether they're told, and `noticesAt`, when they were
 * read, to mark them seen with. They're read in turn with changes to the
 * household, at `at` or the database's time then, so a notice changed
 * after them was changed after `noticesAt`, however long each took.
 */
export async function noticesFor(userId: number, at?: Date) {
  const [membership, planNotices] = await Promise.all([
    findMembership(userId),
    repository.findPlanNotices(userId),
  ])
  const read = membership
    ? await readHousehold(membership.householdId, async db => {
        const now = at ?? (await repository.readClock(db))
        return readNotices(userId, membership.householdId, now, db)
      })
    : await readNotices(userId, undefined, at ?? new Date())
  return { ...read, planNotices }
}

/**
 * Marks these of someone's notices seen, but those changed since `at`, when
 * they were read: one that more dishes were added to since stays new. One
 * changed at that very moment stays new too, as it may have been after.
 */
export async function markSeen(
  userId: number,
  ids: number[],
  at: Date,
  now = new Date(),
) {
  await repository.markSeen(userId, ids, at, now)
}

/** Turns being told when someone plans meals on or off for someone. */
export async function setPlanNotices(userId: number, on: boolean) {
  await repository.setPlanNotices(userId, on)
}
