'use client'

// Next.js 16 forbids passing functions from Server Components to Client
// Components, so `component={Link}` on MUI components needs a client boundary.

export { default as Link } from 'next/link'
