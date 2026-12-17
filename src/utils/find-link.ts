const LINK_IN_TEXT = /https?:\/\/[^\s"'<>]+/i
const BARE_LINK = /^(?:[a-z\d-]+\.)+[a-z]{2,}(?:[/?#]\S*)?$/i
// Punctuation from the sentence around a link, e.g. "Try this: https://…!"
const TRAILING_PUNCTUATION = new Set('!"\',.:;?]}')

function count(text: string, character: string) {
  return text.split(character).length - 1
}

// Keeps a closing parenthesis that belongs to the link, as in .../Pho_(soup).
// The parentheses are counted once, so a long run of them takes no longer
// than the link.
function trimTrailing(link: string) {
  const opened = count(link, '(')
  let closed = count(link, ')')
  let end = link.length
  while (end > 0) {
    const last = link[end - 1]
    const strayParen = last === ')' && closed > opened
    if (!TRAILING_PUNCTUATION.has(last) && !strayParen) break
    if (last === ')') closed -= 1
    end -= 1
  }
  return link.slice(0, end)
}

/**
 * Finds the link in what was pasted or typed: a share message with a link in
 * it, or a link missing its "https://".
 */
export function findLink(text: string): string | undefined {
  const value = text.trim()
  const found =
    LINK_IN_TEXT.exec(value)?.[0] ??
    (BARE_LINK.test(value) ? `https://${value}` : undefined)
  if (!found) return undefined

  try {
    const url = new URL(trimTrailing(found))
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? url.href
      : undefined
  } catch {
    return undefined
  }
}
