-- CreateEnum
CREATE TYPE "ImportMethod" AS ENUM ('MARKUP', 'AI');

-- CreateTable
CREATE TABLE "RecipeImport" (
    "id" SERIAL NOT NULL,
    "urls" TEXT[],
    "recipe" JSONB NOT NULL,
    "method" "ImportMethod" NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecipeImport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiPageRead" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiPageRead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecipeImport_urls_idx" ON "RecipeImport" USING GIN ("urls");

-- CreateIndex
CREATE INDEX "AiPageRead_userId_createdAt_idx" ON "AiPageRead"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "AiPageRead" ADD CONSTRAINT "AiPageRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
