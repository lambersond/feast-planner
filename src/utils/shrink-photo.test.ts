import { fitWithin, PHOTO_SIDE } from './shrink-photo'

describe('utils/shrink-photo', () => {
  it('shrinks a big photo to fit, keeping its shape', () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: PHOTO_SIDE, height: 1176 })
    expect(fitWithin(3024, 4032)).toEqual({ width: 1176, height: PHOTO_SIDE })
  })

  it('leaves a small photo as it is', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 })
  })

  it('never makes a side nothing', () => {
    expect(fitWithin(10_000, 1, 100)).toEqual({ width: 100, height: 1 })
  })
})
