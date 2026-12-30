-- CreateTable
CREATE TABLE "PersonalSwap" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER,
    "householdId" INTEGER,
    "recipeId" INTEGER NOT NULL,
    "insteadOf" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "use" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PersonalSwap_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PersonalSwap_userId_idx" ON "PersonalSwap"("userId");

-- CreateIndex
CREATE INDEX "PersonalSwap_householdId_idx" ON "PersonalSwap"("householdId");

-- CreateIndex
CREATE INDEX "PersonalSwap_recipeId_idx" ON "PersonalSwap"("recipeId");

-- AddForeignKey
ALTER TABLE "PersonalSwap" ADD CONSTRAINT "PersonalSwap_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalSwap" ADD CONSTRAINT "PersonalSwap_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "Household"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalSwap" ADD CONSTRAINT "PersonalSwap_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Each swap belongs to exactly one kitchen: a person's own or a household's
ALTER TABLE "PersonalSwap" ADD CONSTRAINT "PersonalSwap_one_owner_check" CHECK (("userId" IS NULL) <> ("householdId" IS NULL));
