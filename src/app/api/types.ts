/** What a route whose path names something by its id is given. */
export type IdContext = { params: Promise<{ id: string }> }

/** What a route whose path names a share link by its token is given. */
export type TokenContext = { params: Promise<{ token: string }> }
