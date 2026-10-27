-- AlterTable
ALTER TABLE "User" ADD COLUMN     "planNotices" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "PlanNotice" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "householdId" INTEGER NOT NULL,
    "actorId" INTEGER,
    "actorName" TEXT NOT NULL,
    "meals" JSONB NOT NULL,
    "seenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlanNotice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlanNotice_userId_updatedAt_idx" ON "PlanNotice"("userId", "updatedAt");

-- AddForeignKey
ALTER TABLE "PlanNotice" ADD CONSTRAINT "PlanNotice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanNotice" ADD CONSTRAINT "PlanNotice_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "Household"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanNotice" ADD CONSTRAINT "PlanNotice_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

