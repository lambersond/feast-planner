-- CreateEnum
CREATE TYPE "SupportTier" AS ENUM ('TASTY', 'DELICIOUS', 'CHEFS_KISS');

-- AlterTable
-- No one supports Feast Planner yet, so both start empty for everyone
ALTER TABLE "User" ADD COLUMN     "stripeCustomerId" TEXT,
ADD COLUMN     "supportTier" "SupportTier";

-- CreateIndex
CREATE UNIQUE INDEX "User_stripeCustomerId_key" ON "User"("stripeCustomerId");
