-- AlterTable
-- No recipe is a shared copy yet, so nothing else changes for them
ALTER TABLE "Recipe" ADD COLUMN     "sharedBy" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "sharedFromId" INTEGER;

-- CreateTable
CREATE TABLE "RecipeShare" (
    "id" SERIAL NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "seed" TEXT NOT NULL,
    "recipeId" INTEGER,
    "sharerId" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "imageUrl" TEXT NOT NULL DEFAULT '',
    "imported" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecipeShare_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RecipeShare_tokenHash_key" ON "RecipeShare"("tokenHash");

-- CreateIndex
CREATE INDEX "RecipeShare_recipeId_sharerId_idx" ON "RecipeShare"("recipeId", "sharerId");

-- CreateIndex
CREATE INDEX "RecipeShare_sharerId_createdAt_idx" ON "RecipeShare"("sharerId", "createdAt");

-- CreateIndex
CREATE INDEX "RecipeShare_expiresAt_idx" ON "RecipeShare"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Recipe_sharedFromId_authorId_key" ON "Recipe"("sharedFromId", "authorId");

-- AddForeignKey
ALTER TABLE "Recipe" ADD CONSTRAINT "Recipe_sharedFromId_fkey" FOREIGN KEY ("sharedFromId") REFERENCES "RecipeShare"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecipeShare" ADD CONSTRAINT "RecipeShare_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecipeShare" ADD CONSTRAINT "RecipeShare_sharerId_fkey" FOREIGN KEY ("sharerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- AddCheckConstraint
-- A copy someone added from a share link can't be public: it's someone
-- else's recipe. Prisma's schema can't describe a check, so only this
-- migration has it
ALTER TABLE "Recipe" ADD CONSTRAINT "Recipe_shared_copy_not_public"
CHECK (NOT ("sharedBy" <> '' AND "public"));
