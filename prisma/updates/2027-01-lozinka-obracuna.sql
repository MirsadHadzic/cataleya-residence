-- Password of the settlement page (lib/partnerAccess.ts). Only adds one table.

CREATE TABLE IF NOT EXISTS "partner_access" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_access_pkey" PRIMARY KEY ("id")
);

-- Closed for Supabase's own web API, like the other new tables.
ALTER TABLE "partner_access" ENABLE ROW LEVEL SECURITY;
