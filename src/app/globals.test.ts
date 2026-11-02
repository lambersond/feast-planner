/** @jest-environment node */
import { readFileSync } from 'node:fs'
import path from 'node:path'

// What globals.css gives paper: the themes it's for, and their tokens
const css = readFileSync(path.resolve('src/app/globals.css'), 'utf8')
const [, themes = '', tokens = ''] =
  /@media print \{([^{]*)\{([^}]*)\}/.exec(css) ?? []

const printToken = (name: string) =>
  new RegExp(String.raw`--color-${name}:\s*(#[\da-f]{6})`, 'i').exec(
    tokens,
  )?.[1]

describe('app/globals.css', () => {
  // A printer has no navy page, so cream text would be all but invisible
  it('prints black on white, whatever the theme', () => {
    expect(themes.split(',').map(theme => theme.trim())).toEqual([
      ':root',
      '.dark',
    ])
    expect(printToken('text-primary')).toBe('#000000')
    for (const surface of ['page', 'paper', 'card']) {
      expect(printToken(surface)).toBe('#ffffff')
    }
  })
})
