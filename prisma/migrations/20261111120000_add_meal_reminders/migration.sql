-- CreateTable
CREATE TABLE "MealReminder" (
    "userId" INTEGER NOT NULL,
    "hour" INTEGER NOT NULL,
    "timeZone" TEXT NOT NULL,
    "lastSentOn" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MealReminder_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "MealReminder_timeZone_hour_idx" ON "MealReminder"("timeZone", "hour");

-- AddForeignKey
ALTER TABLE "MealReminder" ADD CONSTRAINT "MealReminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- AddCheckConstraint
-- The hour it comes is one of the day's. Prisma's schema can't describe a
-- check, so only this migration has it
ALTER TABLE "MealReminder" ADD CONSTRAINT "MealReminder_hour_of_day"
CHECK ("hour" BETWEEN 0 AND 23);
