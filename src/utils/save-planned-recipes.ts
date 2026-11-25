import { mealPageHref } from './meal-page'
import { addDays, groupByDay } from './meal-schedule'
import { PERSONAL_CACHES } from '@/constants/offline'
import type { NavigatorOnConnection, PreloadedImage } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { PlannedMeal } from '@/schemas/types'

// The days whose meals are saved: today and the six after
const DAYS_AHEAD = 7

// The most pages saved at once, which keeps what each device asks of the
// server bounded
const MOST_PAGES = 14

// A page saved this lately isn't saved again
const RESAVE_AFTER_MS = 12 * 60 * 60 * 1000

// The longest a photo is waited for before the next recipe's turn
const PHOTO_WAIT_MS = 30_000

/**
 * The pages to save for offline of the meals on the plan `scope` from
 * `today` for a week, as their dishes link to them: a meal's page for a
 * meal of more than one dish, and its recipe's page for a meal of one; the
 * soonest first, each once, 14 at most. Meals cooked are done with.
 */
export function plannedPages(
  meals: PlannedMeal[],
  today: string,
  scope?: PlanScopeName,
) {
  const lastDay = addDays(today, DAYS_AHEAD - 1)
  const ahead = meals.filter(meal => meal.date >= today && meal.date <= lastDay)
  const pages = groupByDay(ahead)
    .flatMap(day => day.slots)
    .filter(meal => meal.meals.some(dish => !dish.cookedOn))
    .map(meal =>
      meal.meals.length > 1
        ? mealPageHref(meal, { scope })
        : `/recipes/${meal.meals[0].recipeId}`,
    )
  return [...new Set(pages)].slice(0, MOST_PAGES)
}

/**
 * Whether a page saved when its Date header says was saved lately enough
 * to leave as it is, at `now`.
 */
export function savedLately(savedAt: string | null | undefined, now: number) {
  const at = savedAt ? Date.parse(savedAt) : Number.NaN
  return now - at < RESAVE_AFTER_MS
}

/**
 * The images a page's HTML has the browser load first, such as a recipe's
 * photo, in the sizes it comes in, for the browser to pick as it would.
 */
export function preloadedImages(html: string): PreloadedImage[] {
  const page = new DOMParser().parseFromString(html, 'text/html')
  const links = page.querySelectorAll('link[rel="preload"][as="image"]')
  return [...links]
    .map(link => ({
      srcset: link.getAttribute('imagesrcset') ?? undefined,
      sizes: link.getAttribute('imagesizes') ?? undefined,
      src: link.getAttribute('href') ?? undefined,
    }))
    .filter(image => image.srcset || image.src)
}

/**
 * Whether pages can be saved in the background now: online, with the
 * service worker there to save them, and not where the person asked their
 * browser to save data.
 */
export function canSaveInBackground() {
  try {
    const { connection, onLine, serviceWorker } =
      navigator as NavigatorOnConnection
    return (
      onLine &&
      !connection?.saveData &&
      Boolean(serviceWorker?.controller) &&
      'caches' in globalThis
    )
  } catch {
    // As in a sandboxed frame, where reading navigator.serviceWorker throws
    return false
  }
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// Loads an image as a page would show it, through the service worker,
// which saves it, waiting no longer than a while
function loadImage({ srcset, sizes, src }: PreloadedImage) {
  const loaded = new Promise<void>(resolve => {
    const image = new Image()
    image.addEventListener('load', () => resolve(), { once: true })
    image.addEventListener('error', () => resolve(), { once: true })
    if (sizes) image.sizes = sizes
    if (srcset) image.srcset = srcset
    if (src) image.src = src
  })
  return Promise.race([loaded, wait(PHOTO_WAIT_MS)])
}

/**
 * Has the service worker save `pages` for offline, one at a time, with the
 * photos each has the browser load first: a recipe's, or every dish's of a
 * meal's page. It leaves those saved lately. Stops once `cancelled` says
 * so, or when the network fails.
 */
export async function savePages(pages: string[], cancelled: () => boolean) {
  try {
    const saved = await caches.open(PERSONAL_CACHES.pages)
    for (const page of pages) {
      if (cancelled()) return
      const copy = await saved.match(page)
      if (savedLately(copy?.headers.get('date'), Date.now())) continue

      // Asked for as a page, which the worker saves as it answers
      const response = await fetch(page, { headers: { accept: 'text/html' } })
      if (!response.ok) continue
      for (const image of preloadedImages(await response.text())) {
        await loadImage(image)
      }
    }
  } catch {
    // Offline again; the next time the plan loads catches up
  }
}
