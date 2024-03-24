import assert from 'assert'
import { PrismaClient } from '@prisma/client'
import NextAuth, { NextAuthOptions } from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'

const prisma = new PrismaClient()

const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    }),
  ],
  callbacks: {
    async signIn({ profile }) {
      assert(profile?.email && profile.sub, 'must be logged in with Google to authenticate.')

      await prisma.user.upsert({
        where: { googleId: profile.sub },
        update: { lastLogon: new Date() },
        create: {
          email: profile.email,
          googleId: profile.sub,
          image: profile.image,
          lastLogon: new Date(),
        },
      })

      return true
    },
    async jwt({ token }) {
      if (token?.email) {
        const dbUser = await prisma.user.findUnique({
          where: { email: token.email },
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
  },
} satisfies NextAuthOptions

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }
