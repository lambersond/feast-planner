-- CreateTable
CREATE TABLE "RecipeDraft" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "sourceUrl" TEXT NOT NULL DEFAULT '',
    "recipe" JSONB NOT NULL,
    "warnings" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecipeDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecipeDraft_userId_sourceUrl_idx" ON "RecipeDraft"("userId", "sourceUrl");

-- AddForeignKey
ALTER TABLE "RecipeDraft" ADD CONSTRAINT "RecipeDraft_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
