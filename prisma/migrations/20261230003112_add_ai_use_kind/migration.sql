-- CreateEnum
CREATE TYPE "AiUse" AS ENUM ('READ', 'SWAP_IDEAS');

-- DropIndex
DROP INDEX "AiPageRead_userId_createdAt_idx";

-- AlterTable
ALTER TABLE "AiPageRead" ADD COLUMN     "kind" "AiUse" NOT NULL DEFAULT 'READ';

-- CreateIndex
CREATE INDEX "AiPageRead_userId_kind_createdAt_idx" ON "AiPageRead"("userId", "kind", "createdAt");

-- CreateIndex
CREATE INDEX "AiPageRead_kind_createdAt_idx" ON "AiPageRead"("kind", "createdAt");
