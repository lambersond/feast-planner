export type BookmarkletLinkProps = {
  /** Called when the link is clicked here rather than dragged. */
  onClick?: () => void
}

export type BookmarkletSetupProps = {
  /** The level of its section headings, under the page's own. */
  headingLevel?: 2 | 3
}
