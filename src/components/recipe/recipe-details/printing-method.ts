import { createContext } from 'react'

// The way to cook the recipe picked to print, while it prints. Otherwise
// it's the one chosen on the page that prints
export const PrintingMethodContext = createContext<string | undefined>(
  undefined,
)
