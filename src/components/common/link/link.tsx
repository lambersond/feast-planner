'use client'

import NextLink from 'next/link'

// Next.js 16 forbids passing functions from Server Components to Client
// Components, so `component={Link}` on MUI components needs a client boundary.
export const Link = NextLink
