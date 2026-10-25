-- AlterTable
ALTER TABLE "PlannedMeal" ADD COLUMN     "householdId" INTEGER,
ALTER COLUMN "userId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "ShoppingList" ADD COLUMN     "householdId" INTEGER,
ALTER COLUMN "userId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "PlannedMeal_householdId_date_slot_recipeId_key" ON "PlannedMeal"("householdId", "date", "slot", "recipeId");

-- CreateIndex
CREATE UNIQUE INDEX "ShoppingList_householdId_key" ON "ShoppingList"("householdId");

-- AddForeignKey
ALTER TABLE "PlannedMeal" ADD CONSTRAINT "PlannedMeal_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "Household"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShoppingList" ADD CONSTRAINT "ShoppingList_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "Household"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Each meal and list is on exactly one plan: a person's own or a household's
ALTER TABLE "PlannedMeal" ADD CONSTRAINT "PlannedMeal_one_plan_check" CHECK (("userId" IS NULL) <> ("householdId" IS NULL));
ALTER TABLE "ShoppingList" ADD CONSTRAINT "ShoppingList_one_plan_check" CHECK (("userId" IS NULL) <> ("householdId" IS NULL));
