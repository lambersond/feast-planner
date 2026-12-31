// Loaded afresh for each test, as it keeps the plans it's read
let store: typeof import('./meal-plan-store')

const KEY = 'feast-planner:meal-plan:1'

const stored = () => JSON.parse(localStorage.getItem(KEY) ?? 'null')

function save(plan: object) {
  localStorage.setItem(KEY, JSON.stringify(plan))
}

beforeEach(async () => {
  localStorage.clear()
  jest.restoreAllMocks()
  jest.resetModules()
  store = await import('./meal-plan-store')
})

describe('utils/meal-plan-store', () => {
  it.each<[string, { pantry?: string }, string]>([
    ['some, from a plan saved before there was a slider', {}, 'some'],
    ['the stop saved', { pantry: 'a-lot' }, 'a-lot'],
    ['Not at all, as saved', { pantry: 'not-at-all' }, 'not-at-all'],
    // The choices of the version before, which narrowed the recipes
    ['some, for any recipe', { pantry: 'any' }, 'some'],
    ['some, for some at home', { pantry: 'some-at-home' }, 'some'],
    ['some, for missing a few', { pantry: 'few-missing' }, 'some'],
    ['some, for everything at home', { pantry: 'all-at-home' }, 'some'],
  ])('opens how much the pantry counts as %s', (_case, plan, pantry) => {
    save({ count: 4, ...plan })

    expect(store.getPlan(KEY)).toEqual(
      expect.objectContaining({ count: 4, pantry }),
    )
  })

  describe('relabelPlan', () => {
    it('saves the plan’s chosen and skipped tags as the labels changed, keeping the rest', () => {
      save({ count: 4, tags: ['main-dish', 'quick'], exclude: ['spicy'] })

      store.relabelPlan(
        KEY,
        { from: ['main-dish', 'spicy'], to: 'main dish' },
        [],
      )

      expect(stored()).toEqual(
        expect.objectContaining({
          count: 4,
          tags: ['quick'],
          exclude: ['main dish'],
        }),
      )
    })

    it('leaves storage alone when the plan has none of them', () => {
      save({ tags: ['soup'] })
      const setItem = jest.spyOn(Storage.prototype, 'setItem')

      store.relabelPlan(KEY, { from: ['quick'] }, [])
      store.relabelPlan(store.storageKey(2), { from: ['quick'] }, [])

      expect(setItem).not.toHaveBeenCalled()
      expect(localStorage).toHaveLength(1)
    })

    it('shows the open planner the change straight away', () => {
      save({ tags: ['quick'] })
      const listener = jest.fn()
      const unsubscribe = store.subscribe(listener)
      store.getPlan(KEY)

      store.relabelPlan(KEY, { from: ['quick'], to: 'fast' }, [])

      expect(listener).toHaveBeenCalledTimes(1)
      expect(store.getPlan(KEY).tags).toEqual(['fast'])
      unsubscribe()
    })

    it('keeps the change for this visit when storage won’t save it', () => {
      save({ tags: ['quick'] })
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('QuotaExceededError')
      })

      store.relabelPlan(KEY, { from: ['quick'] }, [])

      expect(store.getPlan(KEY).tags).toEqual([])
    })
  })
})
