-- AlterTable
ALTER TABLE "_SavedRecipes" ADD CONSTRAINT "_SavedRecipes_AB_pkey" PRIMARY KEY ("A", "B");

-- DropIndex
DROP INDEX "_SavedRecipes_AB_unique";
