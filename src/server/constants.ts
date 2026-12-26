/**
 * The locks a change to a pantry takes, with the id of whose it is, so
 * changes to one pantry go in turn: a person's own, and a household's,
 * which has a lock of its own as its id can be a person's too. Here, as
 * moving someone's pantry into a household takes both, as well as the
 * pantry's own changes.
 */
export const PANTRY_LOCKS = { own: 7_520_661, household: 7_520_662 } as const
