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

      const foundUser = await prisma.user.findUnique({
        where: {
          googleId: profile.sub,
        },
      })

      if (!foundUser) {
        await prisma.user.create({
          data: {
            email: profile.email,
            googleId: profile.sub,
            lastLogon: new Date(),
          },
        })
      } else {
        await prisma.user.update({
          where: { id: foundUser.id },
          data: { lastLogon: new Date() },
        })
      }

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
