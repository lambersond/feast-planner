/** @jest-environment node */
import { pageText } from './page-text'

const story = '<p>A long story about tomatoes.</p>'.repeat(30)

describe('server/recipe-import/page-text', () => {
  it('keeps the content, one block per line, with list items marked', () => {
    const html = `<html><body>
      <header><nav><a href="/">Home</a></nav></header>
      <main>
        <article>
          <header><h1>Tomato Soup</h1></header>
          ${story}
          <h2>Ingredients</h2>
          <ul><li>2 lbs   tomatoes</li><li>Salt<br>to taste</li></ul>
          <h2>Steps</h2>
          <ol><li>Roast.</li><li>Blend.</li></ol>
          <div id="comments"><p>Great soup!</p></div>
        </article>
      </main>
      <script>track()</script>
      <footer>© Soup Site</footer>
    </body></html>`

    const text = pageText(html)

    expect(text.startsWith('Tomato Soup\nA long story')).toBe(true)
    expect(
      text.endsWith(
        'Ingredients\n- 2 lbs tomatoes\n- Salt\nto taste\nSteps\n- Roast.\n- Blend.',
      ),
    ).toBe(true)
    for (const left of ['Home', 'track()', 'Great soup!', '© Soup Site']) {
      expect(text).not.toContain(left)
    }
  })

  it('reads the whole page when it has no main content', () => {
    expect(pageText('<body><p>Chili</p><ul><li>Beans</li></ul></body>')).toBe(
      'Chili\n- Beans',
    )
  })

  it('keeps the start and end of long pages', () => {
    const lines = Array.from(
      { length: 100 },
      (_, index) => `<p>Line ${index}</p>`,
    )

    const text = pageText(`<body>${lines.join('')}</body>`, 200)

    expect(text.length).toBeLessThanOrEqual(203)
    expect(text.startsWith('Line 0\n')).toBe(true)
    expect(text.endsWith('Line 99')).toBe(true)
    expect(text).toContain('\n…\n')
  })
})
