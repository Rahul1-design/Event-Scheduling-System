-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "EventStatus" ADD VALUE 'COMPLETED';
ALTER TYPE "EventStatus" ADD VALUE 'NOT_HELD';

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "finalizedAt" TIMESTAMP(3),
ADD COLUMN     "finalizedById" UUID,
ADD COLUMN     "outcomeNotes" TEXT;

-- CreateIndex
CREATE INDEX "Event_finalizedById_idx" ON "Event"("finalizedById");

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_finalizedById_fkey" FOREIGN KEY ("finalizedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
