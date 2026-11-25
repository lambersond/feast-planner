-- AlterTable
ALTER TABLE "PlannedMeal" ADD COLUMN     "main" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
-- A plan's meal has one main dish at most: an index of the dishes marked
-- main for each kind of plan, as the column a plan doesn't use is empty, and
-- empty columns never clash. Prisma's schema can't describe an index of only
-- some rows, so only this migration has them
CREATE UNIQUE INDEX "PlannedMeal_userId_date_slot_main_key" ON "PlannedMeal"("userId", "date", "slot") WHERE "main";

-- CreateIndex
CREATE UNIQUE INDEX "PlannedMeal_householdId_date_slot_main_key" ON "PlannedMeal"("householdId", "date", "slot") WHERE "main";
