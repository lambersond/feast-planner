'use client'

import { PrintRecipeContext } from '../hooks/use-print-recipe'
import { PrintMethodDialog } from './print-method-dialog'
import { PrintingMethodContext } from './printing-method'
import { usePrint } from './use-print'
import type { PrintProviderProps } from './types'

/**
 * Print for the recipe's actions, which first asks which way to cook it to
 * print where it gives more than one, and that way for the printout.
 */
export function PrintProvider({
  methods,
  children,
}: Readonly<PrintProviderProps>) {
  const { asking, printing, print, printWith, cancel } = usePrint(
    methods !== undefined,
  )

  return (
    <PrintRecipeContext.Provider value={print}>
      <PrintingMethodContext.Provider value={printing}>
        {children}
        {asking && methods && (
          <PrintMethodDialog
            {...methods}
            onPrint={printWith}
            onClose={cancel}
          />
        )}
      </PrintingMethodContext.Provider>
    </PrintRecipeContext.Provider>
  )
}
