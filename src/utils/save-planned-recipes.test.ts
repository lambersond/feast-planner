import { addDays } from './meal-schedule'
import {
  canSaveInBackground,
  plannedPages,
  preloadedImages,
  savedLately,
  savePages,
} from './save-planned-recipes'
import { MEAL_SLOTS } from '@/constants'
import type { PlannedMeal } from '@/schemas/types'

const TODAY = '2026-11-19'

let nextId = 1
const meal = (
  recipeId: number,
  date: string,
  slot: PlannedMeal['slot'] = 'dinner',
  cookedOn?: string,
): PlannedMeal => ({ id: nextId++, recipeId, date, slot, cookedOn })

// A recipe's page as the server sends it, with the photo it shows first,
// in the attributes React writes
const recipePage = (photo: string) =>
  `<html><head>
    <link rel="preload" as="image" imageSrcSet="/_next/image?url=${photo}&w=640 640w, /_next/image?url=${photo}&w=1080 1080w" imageSizes="(min-width: 768px) 440px, 100vw" fetchPriority="high"/>
    <link rel="preload" as="font" href="/_next/static/media/font.woff2">
  </head><body><h1>Chili</h1></body></html>`

// The server's answer, as fetch gives it
const answer = (html: string) =>
  ({ ok: true, text: async () => html }) as Response

// The browser as it says it is, with Cache Storage where `caches` says
function browser(
  navigator: { onLine: boolean; saveData?: boolean; worker?: boolean },
  caches = true,
) {
  const { onLine, saveData, worker = true } = navigator
  jest.spyOn(globalThis.navigator, 'onLine', 'get').mockReturnValue(onLine)
  Object.defineProperties(globalThis.navigator, {
    connection: { configurable: true, value: { saveData } },
    serviceWorker: {
      configurable: true,
      value: { controller: worker ? {} : undefined },
    },
  })
  if (caches) {
    Object.defineProperty(globalThis, 'caches', {
      configurable: true,
      value: {},
    })
  }
}

describe('utils/save-planned-recipes', () => {
  describe('plannedPages', () => {
    it('gives the recipes of meals of one dish planned from today for a week, the soonest first, each once', () => {
      const meals = [
        meal(3, '2026-11-21'),
        meal(1, '2026-11-19', 'dinner'),
        meal(2, '2026-11-19', 'breakfast'),
        meal(1, '2026-11-20'),
        meal(4, '2026-11-25'),
        // Next week's
        meal(5, '2026-11-26'),
      ]

      expect(plannedPages(meals, TODAY, 'household')).toEqual([
        '/recipes/2',
        '/recipes/1',
        '/recipes/3',
        '/recipes/4',
      ])
    })

    it.each([
      ['the household’s', 'household', '/meals/2026-11-19/dinner'],
      ['the person’s own', 'me', '/meals/2026-11-19/dinner?plan=me'],
    ] as const)(
      'gives the page of a meal of more than one dish, of %s plan, once, in its place',
      (_, scope, page) => {
        const meals = [
          meal(1, '2026-11-19', 'dinner'),
          meal(2, '2026-11-19', 'lunch'),
          meal(3, '2026-11-19', 'dinner'),
          meal(4, '2026-11-19', 'dinner'),
        ]

        expect(plannedPages(meals, TODAY, scope)).toEqual(['/recipes/2', page])
      },
    )

    it('leaves out meals cooked, and days gone by, keeping a meal with a dish cooked whole', () => {
      const meals = [
        meal(1, '2026-11-19', 'lunch', '2026-11-19'),
        meal(2, '2026-11-18'),
        meal(3, '2026-11-19'),
        meal(4, '2026-11-19', 'dinner', '2026-11-19'),
      ]

      expect(plannedPages(meals, TODAY, 'household')).toEqual([
        '/meals/2026-11-19/dinner',
      ])
    })

    it('gives 14 at most, as three meals a day would be many more', () => {
      const meals = Array.from({ length: 21 }, (_, index) =>
        meal(index + 1, addDays(TODAY, index % 7), MEAL_SLOTS[index % 3]),
      )

      expect(plannedPages(meals, TODAY, 'household')).toHaveLength(14)
    })
  })

  it.each([
    ['an hour ago', 'Thu, 19 Nov 2026 14:00:00 GMT', true],
    ['almost 12 hours ago', 'Thu, 19 Nov 2026 03:01:00 GMT', true],
    ['12 hours ago', 'Thu, 19 Nov 2026 03:00:00 GMT', false],
    ['yesterday', 'Wed, 18 Nov 2026 15:00:00 GMT', false],
    ['at a time it doesn’t say', 'soon', false],
    ['never', undefined, false],
  ])('savedLately says a page saved %s is left as it is', (_, at, left) => {
    expect(savedLately(at, Date.parse('Thu, 19 Nov 2026 15:00:00 GMT'))).toBe(
      left,
    )
  })

  describe('canSaveInBackground', () => {
    afterEach(() => {
      jest.restoreAllMocks()
      Reflect.deleteProperty(globalThis.navigator, 'connection')
      Reflect.deleteProperty(globalThis.navigator, 'serviceWorker')
      Reflect.deleteProperty(globalThis, 'caches')
    })

    it.each([
      ['online, with the worker', { onLine: true }, true, true],
      ['offline', { onLine: false }, true, false],
      ['asked to save data', { onLine: true, saveData: true }, true, false],
      ['without the worker', { onLine: true, worker: false }, true, false],
      ['without Cache Storage', { onLine: true }, false, false],
    ])('says whether pages are saved %s', (_, navigator, caches, can) => {
      browser(navigator, caches)

      expect(canSaveInBackground()).toBe(can)
    })
  })

  it('preloadedImages finds the photos a page has the browser load first, in their sizes', () => {
    expect(preloadedImages(recipePage('chili.jpg'))).toEqual([
      {
        srcset:
          '/_next/image?url=chili.jpg&w=640 640w, /_next/image?url=chili.jpg&w=1080 1080w',
        sizes: '(min-width: 768px) 440px, 100vw',
        src: undefined,
      },
    ])
  })

  describe('savePages', () => {
    // The pages the service worker saved, with when, by address
    let saved: Record<string, string>
    // The photos loaded, in the size the browser picked from
    let photos: { srcset: string; sizes: string }[]

    class FakeImage extends EventTarget {
      sizes = ''
      set srcset(srcset: string) {
        photos.push({ srcset, sizes: this.sizes })
        queueMicrotask(() => this.dispatchEvent(new Event('load')))
      }
    }

    beforeEach(() => {
      saved = {}
      photos = []
      jest.spyOn(Date, 'now').mockReturnValue(Date.parse(SAVED_NOW))
      Object.defineProperty(globalThis, 'caches', {
        configurable: true,
        value: {
          open: jest.fn(async () => ({
            match: async (page: string) =>
              saved[page] && { headers: { get: () => saved[page] } },
          })),
        },
      })
      jest
        .spyOn(globalThis, 'Image')
        .mockImplementation(() => new FakeImage() as never)
      globalThis.fetch = jest.fn(async (page: string) =>
        answer(recipePage(`${page}.jpg`)),
      ) as never
    })

    afterEach(() => {
      jest.restoreAllMocks()
      Reflect.deleteProperty(globalThis, 'caches')
    })

    const SAVED_NOW = 'Thu, 19 Nov 2026 15:00:00 GMT'

    it('asks for each page as a page, one at a time, with the photo it shows first, for the worker to save', async () => {
      await savePages(['/recipes/1', '/recipes/2'], () => false)

      expect(jest.mocked(globalThis.fetch).mock.calls).toEqual([
        ['/recipes/1', { headers: { accept: 'text/html' } }],
        ['/recipes/2', { headers: { accept: 'text/html' } }],
      ])
      expect(photos.map(({ srcset }) => srcset.split(' ', 1)[0])).toEqual([
        '/_next/image?url=/recipes/1.jpg&w=640',
        '/_next/image?url=/recipes/2.jpg&w=640',
      ])
      expect(photos[0].sizes).toBe('(min-width: 768px) 440px, 100vw')
    })

    it('leaves a page saved in the last 12 hours, and saves one saved before', async () => {
      saved['/recipes/1'] = 'Thu, 19 Nov 2026 10:00:00 GMT'
      saved['/recipes/2'] = 'Wed, 18 Nov 2026 10:00:00 GMT'

      await savePages(['/recipes/1', '/recipes/2'], () => false)

      expect(globalThis.fetch).toHaveBeenCalledTimes(1)
      expect(globalThis.fetch).toHaveBeenCalledWith(
        '/recipes/2',
        expect.anything(),
      )
    })

    it('stops once it’s no longer wanted, as when the page closes', async () => {
      let wanted = true
      jest.mocked(globalThis.fetch).mockImplementation(async () => {
        wanted = false
        return answer('')
      })

      await savePages(['/recipes/1', '/recipes/2'], () => !wanted)

      expect(globalThis.fetch).toHaveBeenCalledTimes(1)
    })

    it('stops quietly when the network fails, as offline again', async () => {
      jest
        .mocked(globalThis.fetch)
        .mockRejectedValue(new TypeError('Failed to fetch'))

      await expect(
        savePages(['/recipes/1', '/recipes/2'], () => false),
      ).resolves.toBeUndefined()

      expect(globalThis.fetch).toHaveBeenCalledTimes(1)
    })
  })
})
