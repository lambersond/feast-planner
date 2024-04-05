'use client'
import { CssBaseline, ThemeProvider } from '@mui/material'
import { AppRouterCacheProvider } from '@mui/material-nextjs/v14-appRouter'
import { SessionProvider } from 'next-auth/react'
import { ResponsiveAppBar } from '@/components/responsive-app-bar'
import { ModalProvider } from '@/hooks/use-modals'
import { RecipesProvider } from '@/hooks/use-recipes'
import theme from '@/theme'
import type { ReactNode } from 'react'

export function Providers({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AppRouterCacheProvider options={{ enableCssLayer: true }}>
      <SessionProvider>
        <RecipesProvider>
          <ThemeProvider theme={theme}>
            <ModalProvider>
              <CssBaseline />
              <ResponsiveAppBar />
              {children}
            </ModalProvider>
          </ThemeProvider>
        </RecipesProvider>
      </SessionProvider>
    </AppRouterCacheProvider>
  )
}
