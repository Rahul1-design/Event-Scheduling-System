-- CreateEnum
CREATE TYPE "ScheduleMode" AS ENUM ('SINGLE', 'MULTI_DAY', 'DAILY');

-- AlterTable
ALTER TABLE "Event" ADD COLUMN "scheduleMode" "ScheduleMode" NOT NULL DEFAULT 'SINGLE';

-- A venue can no longer rely on one overall event range: daily recurring
-- events only occupy selected days. Replace the old Event-level constraint
-- with a per-schedule exclusion constraint.
ALTER TABLE "Event" DROP CONSTRAINT IF EXISTS "event_no_venue_overlap";

-- CreateTable
CREATE TABLE "VenueSpecialHours" (
    "id" UUID NOT NULL,
    "venueId" UUID NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VenueSpecialHours_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "VenueSpecialHours_range_valid" CHECK ("startsAt" < "endsAt")
);

-- CreateTable
CREATE TABLE "VenueClosure" (
    "id" UUID NOT NULL,
    "venueId" UUID NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VenueClosure_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "VenueClosure_range_valid" CHECK ("startsAt" < "endsAt")
);

-- CreateTable
CREATE TABLE "EventSchedule" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "venueId" UUID,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventSchedule_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "EventSchedule_range_valid" CHECK ("startsAt" < "endsAt")
);

-- CreateIndex
CREATE INDEX "VenueSpecialHours_venueId_startsAt_idx" ON "VenueSpecialHours"("venueId", "startsAt");

-- CreateIndex
CREATE INDEX "VenueClosure_venueId_startsAt_idx" ON "VenueClosure"("venueId", "startsAt");

-- CreateIndex
CREATE INDEX "EventSchedule_eventId_startsAt_idx" ON "EventSchedule"("eventId", "startsAt");

-- CreateIndex
CREATE INDEX "EventSchedule_venueId_startsAt_endsAt_idx" ON "EventSchedule"("venueId", "startsAt", "endsAt");

-- AddForeignKey
ALTER TABLE "VenueSpecialHours" ADD CONSTRAINT "VenueSpecialHours_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenueClosure" ADD CONSTRAINT "VenueClosure_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventSchedule" ADD CONSTRAINT "EventSchedule_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventSchedule" ADD CONSTRAINT "EventSchedule_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill one schedule entry for every existing event that already has a
-- complete slot. Only active events hold the venue in the exclusion
-- constraint; rejected/cancelled/finished history stays non-blocking.
INSERT INTO "EventSchedule" ("id", "eventId", "venueId", "startsAt", "endsAt", "position")
SELECT gen_random_uuid(), e."id",
       CASE WHEN e."status" IN ('PENDING_APPROVAL', 'SCHEDULED') THEN e."venueId" ELSE NULL END,
       e."startsAt", e."endsAt", 0
FROM "Event" e
WHERE e."startsAt" IS NOT NULL AND e."endsAt" IS NOT NULL AND e."startsAt" < e."endsAt";

-- Per-occurrence overlap protection, including across different events.
ALTER TABLE "EventSchedule" ADD CONSTRAINT "event_no_venue_overlap"
  EXCLUDE USING gist ("venueId" WITH =, tsrange("startsAt", "endsAt") WITH &&)
  WHERE ("venueId" IS NOT NULL);
