/** @jest-environment node */
import { NavigationRequest, SITE } from './test-worker'
import {
  codeLeftBehind,
  dataCacheKey,
  isData,
  isPage,
  pageCacheKey,
} from './utils'

const TODAY = '2026-11-19'

// The key a plan's list is kept under, asked for on the day `from`
const key = (from: string, scope: string) =>
  dataCacheKey(`${SITE}/api/shopping-list?scope=${scope}&from=${from}`, from)

describe('service-worker/utils', () => {
  describe('dataCacheKey', () => {
    it.each([
      [
        'the plan from today on, without the day',
        '/api/meal-plan?from=2026-11-19&scope=me',
        '/api/meal-plan?scope=me',
      ],
      [
        'a week of the plan before, by its days',
        '/api/meal-plan?from=2026-11-08&to=2026-11-14&scope=me',
        '/api/meal-plan?from=2026-11-08&scope=me&to=2026-11-14',
      ],
      [
        'this week’s days up to yesterday, by the week’s first day',
        '/api/meal-plan?from=2026-11-15&to=2026-11-18&scope=household',
        '/api/meal-plan?from=2026-11-15&scope=household',
      ],
      [
        'what was had, without the day',
        '/api/meal-plan/history?today=2026-11-19&scope=household',
        '/api/meal-plan/history?scope=household',
      ],
      [
        'the meals cooked up to today, without the days',
        '/api/meal-plan/cooked?since=2026-08-22&until=2026-11-19&scope=me',
        '/api/meal-plan/cooked?scope=me',
      ],
      [
        'the meals cooked before those, by their days',
        '/api/meal-plan/cooked?since=2026-05-24&until=2026-08-21&scope=me',
        '/api/meal-plan/cooked?scope=me&since=2026-05-24&until=2026-08-21',
      ],
      [
        'the shopping list, without the day',
        '/api/shopping-list?from=2026-11-19&scope=household',
        '/api/shopping-list?scope=household',
      ],
      [
        'the pantry, without the day',
        '/api/pantry?today=2026-11-19',
        '/api/pantry',
      ],
      ['the recipes, as they are', '/api/user', '/api/user'],
      ['who’s signed in, as it is', '/api/auth/session', '/api/auth/session'],
    ])('keeps %s', (_, asked, kept) => {
      expect(dataCacheKey(`${SITE}${asked}`, TODAY)).toBe(`${SITE}${kept}`)
    })

    it('keeps the same plan’s list under one key whatever day it’s asked on, apart from the other plan’s', () => {
      expect(key('2026-11-20', 'me')).toBe(key('2026-11-19', 'me'))
      expect(key('2026-11-19', 'household')).not.toBe(key('2026-11-19', 'me'))
    })
  })

  it.each([
    ['the recipes', '/api/user', true],
    ['the plan', '/api/meal-plan', true],
    ['what was had', '/api/meal-plan/history', true],
    ['what was cooked', '/api/meal-plan/cooked', true],
    ['the shopping list', '/api/shopping-list', true],
    ['the pantry', '/api/pantry', true],
    ['the household', '/api/household', true],
    ['who’s signed in', '/api/auth/session', true],
    ['a meal on the plan', '/api/meal-plan/12', false],
    ['a list’s items', '/api/shopping-list/items', false],
    ['a change to the pantry', '/api/pantry/items', false],
    // Counted against the pantry only while online
    ['what the recipes need', '/api/pantry/recipe-needs', false],
    ['an import', '/api/recipe/import', false],
    ['the notifications', '/api/household/notices', false],
    ['who the person is', '/api/user/me', false],
  ])('isData says whether %s is kept offline', (_, path, kept) => {
    expect(isData(new URL(`${SITE}${path}?scope=me`))).toBe(kept)
  })

  it.each([
    [
      'a meal’s page under its meal and plan, whichever dish and from wherever',
      '/meals/2026-11-25/dinner?plan=me&dish=12&from=week',
      '/meals/2026-11-25/dinner?plan=me',
    ],
    [
      'the household’s meal’s page under its meal alone',
      '/meals/2026-11-25/dinner?from=plan&dish=12',
      '/meals/2026-11-25/dinner',
    ],
    [
      'the pantry under its own address, from wherever',
      '/pantry?from=planner',
      '/pantry',
    ],
    [
      'any other page under its own address',
      '/week?start=2026-11-30&from=plan',
      '/week?start=2026-11-30&from=plan',
    ],
  ])('pageCacheKey keeps %s', (_, asked, kept) => {
    expect(pageCacheKey(`${SITE}${asked}`)).toBe(`${SITE}${kept}`)
  })

  describe('isPage', () => {
    const page = (request: Request) => isPage(request, new URL(request.url))

    it.each([
      ['a page load', new NavigationRequest(`${SITE}/week`), true],
      [
        'a page the app asks for to keep',
        new Request(`${SITE}/recipes/12`, { headers: { accept: 'text/html' } }),
        true,
      ],
      [
        'Next’s request for a page’s data',
        new Request(`${SITE}/week?_rsc=1x`, { headers: { rsc: '1' } }),
        false,
      ],
      [
        'Next’s request for a page’s data, as an address only',
        new Request(`${SITE}/week?_rsc=1x`, { headers: { accept: '*/*' } }),
        false,
      ],
      [
        'a page’s data, asked for with its headers only',
        new Request(`${SITE}/week`, {
          headers: { rsc: '1', accept: 'text/html' },
        }),
        false,
      ],
      [
        'the API, even loaded as a page',
        new NavigationRequest(`${SITE}/api/auth/signin`),
        false,
      ],
      [
        'the app’s code',
        new NavigationRequest(`${SITE}/_next/static/a.js`),
        false,
      ],
      ['a fetch of a page for its data', new Request(`${SITE}/week`), false],
    ])('says whether %s is a page', (_, request, isOne) => {
      expect(page(request)).toBe(isOne)
    })
  })

  it('codeLeftBehind finds the code kept that a new version doesn’t keep', () => {
    const kept = [
      `${SITE}/_next/static/chunks/old.js`,
      `${SITE}/_next/static/chunks/shared.js`,
      `${SITE}/offline.html?__WB_REVISION__=1`,
    ]
    const keptNow = new Set([
      `${SITE}/_next/static/chunks/shared.js`,
      `${SITE}/_next/static/chunks/new.js`,
      `${SITE}/offline.html?__WB_REVISION__=2`,
    ])

    expect(codeLeftBehind(kept, keptNow)).toEqual([
      `${SITE}/_next/static/chunks/old.js`,
    ])
  })
})
