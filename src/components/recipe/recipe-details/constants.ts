// Edge to edge on phones, beside the title on larger screens. It grows on
// phones to fit what's in it, such as a long reason a photo wasn't added
export const PHOTO_FRAME =
  'relative -mx-4 grid min-h-46 place-items-center overflow-hidden bg-card text-text-tertiary outline-none sm:-mx-6 md:mx-0 md:aspect-4/3 md:max-w-110 md:flex-[1_1_22rem] md:rounded-[1.75rem] md:shadow-card'

export const PHOTO_SIZES = '(min-width: 768px) 440px, 100vw'

// On phones the tabs name each part, so the headings are for screen readers.
// Paper has no tabs, so a printout shows them whatever its width
export const PART_HEADING =
  'font-display text-[1.75rem] max-md:sr-only print:not-sr-only'

// A recipe's whole page, under the app bar
export const RECIPE_PAGE =
  'flex w-full max-w-6xl flex-col gap-8 pt-4 md:gap-14 md:pt-8'
