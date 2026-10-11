-- AlterTable
ALTER TABLE "ShoppingList" ADD COLUMN     "meals" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "ShoppingListItem" ADD COLUMN     "uses" JSONB NOT NULL DEFAULT '{}';
