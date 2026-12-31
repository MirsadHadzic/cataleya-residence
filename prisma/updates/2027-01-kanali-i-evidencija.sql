-- Channels, daily record, change history and report settings.
-- Only adds tables and columns, and every statement can run again safely.
-- Production builds run this file by themselves (scripts/apply-db-updates.mjs);
-- it can also be pasted into the Supabase SQL editor.

ALTER TABLE "booking_inquiries" ADD COLUMN IF NOT EXISTS "locale" TEXT;
ALTER TABLE "booking_inquiries" ADD COLUMN IF NOT EXISTS "landingPath" TEXT;
ALTER TABLE "booking_inquiries" ADD COLUMN IF NOT EXISTS "referrer" TEXT;
ALTER TABLE "booking_inquiries" ADD COLUMN IF NOT EXISTS "utmSource" TEXT;
ALTER TABLE "booking_inquiries" ADD COLUMN IF NOT EXISTS "utmMedium" TEXT;
ALTER TABLE "booking_inquiries" ADD COLUMN IF NOT EXISTS "utmCampaign" TEXT;

ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "channel" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "foundVia" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "bookedAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "feedId" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "externalUid" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "externalRef" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "syncState" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "missingSince" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP(3);
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "guestCountry" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "commissionAmount" DOUBLE PRECISION;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "priceCurrency" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "partnerShare" BOOLEAN;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "marketing" TEXT;

CREATE TABLE IF NOT EXISTS "channel_feeds" (
    "id" TEXT NOT NULL,
    "apartmentId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "importUrl" TEXT,
    "exportToken" TEXT NOT NULL,
    "lastTriedAt" TIMESTAMP(3),
    "lastOkAt" TIMESTAMP(3),
    "lastError" TEXT,
    "lastEvents" INTEGER,
    "lastPulledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "channel_feeds_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "day_checks" (
    "id" TEXT NOT NULL,
    "apartmentId" TEXT NOT NULL,
    "night" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "day_checks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "audit_logs" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actor" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "bookingId" TEXT,
    "apartmentId" TEXT,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "report_settings" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "bookingRate" DOUBLE PRECISION NOT NULL DEFAULT 15,
    "airbnbRate" DOUBLE PRECISION NOT NULL DEFAULT 15.5,
    "otherRate" DOUBLE PRECISION NOT NULL DEFAULT 15,
    "partnerName" TEXT NOT NULL DEFAULT '',
    "partnerRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "trackFrom" TEXT NOT NULL DEFAULT '2027-01-01',
    "reminderOn" BOOLEAN NOT NULL DEFAULT false,
    "reminderSentOn" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_settings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "bookings_apartmentId_checkIn_idx" ON "bookings"("apartmentId", "checkIn");
CREATE INDEX IF NOT EXISTS "bookings_feedId_externalUid_idx" ON "bookings"("feedId", "externalUid");
CREATE UNIQUE INDEX IF NOT EXISTS "channel_feeds_exportToken_key" ON "channel_feeds"("exportToken");
CREATE UNIQUE INDEX IF NOT EXISTS "channel_feeds_apartmentId_channel_key" ON "channel_feeds"("apartmentId", "channel");
CREATE UNIQUE INDEX IF NOT EXISTS "day_checks_apartmentId_night_key" ON "day_checks"("apartmentId", "night");
CREATE INDEX IF NOT EXISTS "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");
CREATE INDEX IF NOT EXISTS "audit_logs_bookingId_idx" ON "audit_logs"("bookingId");

DO $$ BEGIN
    ALTER TABLE "channel_feeds" ADD CONSTRAINT "channel_feeds_apartmentId_fkey" FOREIGN KEY ("apartmentId") REFERENCES "apartments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "day_checks" ADD CONSTRAINT "day_checks_apartmentId_fkey" FOREIGN KEY ("apartmentId") REFERENCES "apartments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "bookings" ADD CONSTRAINT "bookings_feedId_fkey" FOREIGN KEY ("feedId") REFERENCES "channel_feeds"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Supabase also offers tables of the public schema through its own web API. Row level security
-- without policies keeps these tables closed there; the site itself is the owner and is not affected.
ALTER TABLE "channel_feeds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "day_checks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "report_settings" ENABLE ROW LEVEL SECURITY;
