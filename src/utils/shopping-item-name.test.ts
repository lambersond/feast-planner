import { tidyItemName } from './shopping-item-name'

describe('utils/shopping-item-name', () => {
  it.each([
    ['milk', 'Milk'],
    ['  paper   towels. ', 'Paper towels'],
    ['eggs!?', 'Eggs'],
    ['iPhone charger', 'iPhone charger'],
    ['élan', 'Élan'],
    ['...', ''],
  ])('keeps “%s” as “%s”', (written, kept) => {
    expect(tidyItemName(written)).toBe(kept)
  })
})
