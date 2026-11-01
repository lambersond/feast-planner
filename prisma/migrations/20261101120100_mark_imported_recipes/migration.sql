-- AlterTable
ALTER TABLE "Recipe" ADD COLUMN     "imported" BOOLEAN NOT NULL DEFAULT false;

-- Recipes saved with a link to a site were imported from it, so they stay
-- private from now on: nobody can claim a site's recipe as their own. Those
-- that were public become private, seen only by their maker's household
UPDATE "Recipe" SET "imported" = true, "public" = false
WHERE "sourceUrl" ~* '^\s*https?:';

-- AddCheckConstraint
-- A recipe imported from a site can't be public. Prisma's schema can't
-- describe a check, so only this migration has it
ALTER TABLE "Recipe" ADD CONSTRAINT "Recipe_imported_not_public"
CHECK (NOT ("imported" AND "public"));
