-- AlterTable. Today by default, only so adds from the code still running
-- while this deploys keep working: new code always sets storedOn.
ALTER TABLE "PantryItem" ADD COLUMN     "storedOn" DATE DEFAULT CURRENT_DATE,
ADD COLUMN     "expiresOn" DATE;

-- Things already there were stored on the day they were added: the
-- browser's day then (seenOn), unless a Still have moved it on, and no
-- later than the row was made (createdAt, which Undo renews)
UPDATE "PantryItem" SET "storedOn" = LEAST("seenOn", "createdAt"::date);

ALTER TABLE "PantryItem" ALTER COLUMN "storedOn" SET NOT NULL;
