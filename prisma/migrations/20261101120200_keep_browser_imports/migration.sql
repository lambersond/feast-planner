-- AlterTable
-- Every import kept before this was read by the server, as the default says
ALTER TABLE "RecipeImport" ADD COLUMN     "fromBrowser" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sentById" INTEGER;

-- CreateIndex
CREATE INDEX "RecipeImport_sentById_idx" ON "RecipeImport"("sentById");

-- AddForeignKey
ALTER TABLE "RecipeImport" ADD CONSTRAINT "RecipeImport_sentById_fkey" FOREIGN KEY ("sentById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
