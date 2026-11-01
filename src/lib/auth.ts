import assert from 'node:assert'
import { getServerSession, type NextAuthOptions } from 'next-auth'
import GoogleProvider, { type GoogleProfile } from 'next-auth/providers/google'
import prisma from '@/lib/prisma'

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    }),
  ],
  callbacks: {
    async signIn({ profile }) {
      assert.ok(
        profile?.email && profile.sub,
        'must be logged in with Google to authenticate.',
      )

      await prisma.user.upsert({
        where: { googleId: profile.sub },
        update: { lastLogon: new Date() },
        create: {
          email: profile.email,
          name: profile.name,
          googleId: profile.sub,
          image: (profile as GoogleProfile).picture,
          lastLogon: new Date(),
        },
        select: { id: true },
      })

      return true
    },
    async jwt({ token }) {
      if (token?.email) {
        // Read each time the session is checked, so only the id it needs
        const dbUser = await prisma.user.findUnique({
          where: { email: token.email },
          select: { id: true },
        })
        if (dbUser) {
          return {
            ...token,
            id: dbUser.id,
          }
        }
      }

      return token
    },
    // Exposes the user's id to the client, e.g. to tell their own recipes apart
    session({ session, token }) {
      return { ...session, user: { ...session.user, id: token.id } }
    },
  },
} satisfies NextAuthOptions

/** The signed-in user's id in Server Components, if anyone is signed in. */
export async function getSessionUserId(): Promise<number | undefined> {
  const session = await getServerSession(authOptions)
  return session?.user?.id
}
