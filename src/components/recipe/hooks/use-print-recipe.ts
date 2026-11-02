import { createContext, use } from 'react'

// Printing the recipe the page shows. Where the page gives more than one
// way to cook it, this asks which way to print first; without that to ask,
// it prints straight away
export const PrintRecipeContext = createContext<VoidFunction>(() =>
  globalThis.print(),
)

export const usePrintRecipe = () => use(PrintRecipeContext)
