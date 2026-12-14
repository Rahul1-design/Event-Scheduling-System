-- CreateEnum
CREATE TYPE "PaymentProvider" AS ENUM ('SIMULATED', 'ESEWA', 'KHALTI', 'CONNECTIPS');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED');

-- AlterTable: add new payment columns. Required columns are added nullable,
-- backfilled from existing rows, then marked NOT NULL.
ALTER TABLE "Payment" ADD COLUMN "payeeId" UUID,
ADD COLUMN "provider" "PaymentProvider" NOT NULL DEFAULT 'SIMULATED',
ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'NPR',
ADD COLUMN "idempotencyKey" TEXT,
ADD COLUMN "rawPayload" JSONB;

-- Backfill the payee from the booking's event organizer (the merchant of record).
UPDATE "Payment" p
SET "payeeId" = e."organizerId"
FROM "Booking" b
JOIN "Event" e ON e."id" = b."eventId"
WHERE b."id" = p."bookingId";

-- Backfill idempotency keys for legacy simulated payments.
UPDATE "Payment"
SET "idempotencyKey" = 'legacy-' || "id"::text
WHERE "idempotencyKey" IS NULL;

ALTER TABLE "Payment" ALTER COLUMN "payeeId" SET NOT NULL,
ALTER COLUMN "idempotencyKey" SET NOT NULL;

-- CreateTable
CREATE TABLE "Refund" (
    "id" UUID NOT NULL,
    "paymentId" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "reason" TEXT,
    "status" "RefundStatus" NOT NULL DEFAULT 'PENDING',
    "providerRef" TEXT,
    "initiatedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "Refund_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_idempotencyKey_key" ON "Payment"("idempotencyKey");
CREATE INDEX "Payment_payeeId_idx" ON "Payment"("payeeId");
CREATE INDEX "Refund_paymentId_idx" ON "Refund"("paymentId");
CREATE INDEX "Refund_initiatedById_idx" ON "Refund"("initiatedById");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_payeeId_fkey" FOREIGN KEY ("payeeId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_initiatedById_fkey" FOREIGN KEY ("initiatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
