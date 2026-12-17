import { cleanLine, cleanLines, straightQuotes } from './clean-lines'

describe('cleanLine', () => {
  it.each([
    ['bold in a heading', '## **Ingredients**', '## Ingredients'],
    ['bold', '- **2 cups** flour', '- 2 cups flour'],
    ['bold in underscores', '__Serves:__ 4', 'Serves: 4'],
    ['italics', '*Optional:* _a pinch_ of salt', 'Optional: a pinch of salt'],
    ['code', 'Heat to `350°F`', 'Heat to 350°F'],
    ['a link', 'See [my notes](https://example.com)', 'See my notes'],
    ['an image', '![Pie](https://example.com/pie.png) Pie', 'Pie Pie'],
    ['escapes', String.raw`1\. Mix 2 \* 3 \_ok\_`, '1. Mix 2 * 3 _ok_'],
    ['a quote', '> > Serves 4', 'Serves 4'],
    ['a keycap before emoji', '1️⃣ Preheat 🔥 the oven', '1. Preheat the oven'],
    ['the keycap ten', '🔟 Serve', '10. Serve'],
    ['a space left before the end', 'Banana Bread 🍌:', 'Banana Bread:'],
    ['spaces, but not tabs', 'Salt  \t 1 tsp', 'Salt \t 1 tsp'],
  ])('removes %s', (_name, raw, text) => {
    expect(cleanLine(raw).text).toBe(text)
  })

  it.each(['snake__case__name', '2 * 3 * 4', '** not bold **'])(
    'leaves %p as it is',
    raw => {
      expect(cleanLine(raw).text).toBe(raw)
    },
  )

  it('records bold spans, and whether the line is all bold', () => {
    expect(
      cleanLine('Here is **Classic Pancakes** 🥞, **easy**!'),
    ).toMatchObject({ boldSpans: ['Classic Pancakes', 'easy'], bold: false })
    expect(cleanLine('1. **For the sauce:**')).toMatchObject({
      text: '1. For the sauce:',
      bold: true,
    })
    expect(cleanLine('**Filling**:')).toMatchObject({ bold: true })
    expect(cleanLine('🫑 **Veggies**')).toMatchObject({
      text: 'Veggies',
      bold: true,
    })
  })

  it('keeps the indent, a tab as 4', () => {
    expect(cleanLine('  \t- Use a fork.').indent).toBe(6)
  })

  it('marks rules', () => {
    expect(cleanLine(' - - - ')).toMatchObject({ rule: true, text: '- - -' })
    expect(cleanLine('***').rule).toBe(true)
    expect(cleanLine('--').rule).toBe(false)
  })

  it('keeps curly quotes in the text, and straight ones to match', () => {
    expect(cleanLine('Grandma’s “best”')).toMatchObject({
      text: 'Grandma’s “best”',
      match: 'Grandma\'s "best"',
    })
    expect(straightQuotes('‘a’ “b”')).toBe('\'a\' "b"')
  })
})

describe('cleanLines', () => {
  it('drops fences, and leaves a long line uncleaned', () => {
    const long = `**${'a'.repeat(4000)}**`
    const lines = cleanLines(['```json', '{"a": 1}', '~~~', long].join('\n'))

    expect(lines.map(line => line.text)).toEqual(['{"a": 1}', long])
    expect(lines[1]).toMatchObject({ long: true, bold: false, boldSpans: [] })
  })
})
