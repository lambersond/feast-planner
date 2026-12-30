-- AlterTable
ALTER TABLE "Ingredient" ADD COLUMN     "swaps" TEXT[] DEFAULT ARRAY[]::TEXT[];
