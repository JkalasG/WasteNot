-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SELLER', 'BUYER', 'ADMIN');

-- CreateEnum
CREATE TYPE "BusinessType" AS ENUM ('RESTAURANT', 'BAKERY', 'CAFE', 'HOTEL', 'DINER', 'CATERING', 'DARK_KITCHEN', 'COMMUNITY_KITCHEN', 'DISTRIBUTOR');

-- CreateEnum
CREATE TYPE "Language" AS ENUM ('es', 'en');

-- CreateEnum
CREATE TYPE "UnitSystem" AS ENUM ('METRIC', 'IMPERIAL');

-- CreateEnum
CREATE TYPE "LotCategory" AS ENUM ('VEGETABLES', 'PROTEINS', 'DAIRY', 'BAKERY', 'PREPARED_BASES');

-- CreateEnum
CREATE TYPE "QuantityUnit" AS ENUM ('KG', 'LITER', 'UNIT');

-- CreateEnum
CREATE TYPE "ItemState" AS ENUM ('RAW', 'PRE_PREPARED', 'FACTORY_SEALED');

-- CreateEnum
CREATE TYPE "StorageType" AS ENUM ('REFRIGERATED', 'FROZEN', 'AMBIENT');

-- CreateEnum
CREATE TYPE "Allergen" AS ENUM ('GLUTEN', 'MILK', 'EGGS', 'FISH', 'SHELLFISH', 'TREE_NUTS', 'PEANUTS', 'SOY', 'SESAME');

-- CreateEnum
CREATE TYPE "PriceMode" AS ENUM ('MANUAL', 'AUTO');

-- CreateEnum
CREATE TYPE "LotStatus" AS ENUM ('AVAILABLE', 'LOCKED', 'RESERVED', 'COMPLETED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "FulfillmentMethod" AS ENUM ('PICKUP', 'DELIVERY');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('PENDING_SELLER', 'CONFIRMED', 'IN_TRANSIT', 'COMPLETED', 'REJECTED', 'CANCELLED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'IN_REVIEW', 'CONFIRMED', 'REJECTED', 'NOT_REQUIRED');

-- CreateEnum
CREATE TYPE "ScheduledPriceKind" AS ENUM ('CHANGE', 'PROMO');

-- CreateEnum
CREATE TYPE "ScheduledPriceStatus" AS ENUM ('PENDING', 'ACTIVE', 'DONE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PriceChangeSource" AS ENUM ('INITIAL', 'MANUAL', 'AUTO', 'SCHEDULED', 'PROMO', 'SUGGESTION');

-- CreateTable
CREATE TABLE "businesses" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" "BusinessType" NOT NULL,
    "role" "Role" NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "language" "Language" NOT NULL DEFAULT 'en',
    "country" CHAR(2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "timezone" TEXT NOT NULL,
    "unit_system" "UnitSystem" NOT NULL DEFAULT 'METRIC',
    "tax_id" TEXT,
    "sanitary_license" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "address" TEXT,
    "phone" TEXT,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "payment_instructions" TEXT,
    "offers_delivery" BOOLEAN NOT NULL DEFAULT false,
    "delivery_radius_km" DOUBLE PRECISION,
    "delivery_fee" DECIMAL(12,2),
    "no_sale_alerts_enabled" BOOLEAN NOT NULL DEFAULT true,
    "no_sale_alert_percents" INTEGER[] DEFAULT ARRAY[50, 80]::INTEGER[],
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "businesses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "favorites" (
    "buyer_id" UUID NOT NULL,
    "seller_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("buyer_id","seller_id")
);

-- CreateTable
CREATE TABLE "flash_lots" (
    "id" UUID NOT NULL,
    "seller_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "category" "LotCategory" NOT NULL,
    "quantity" DECIMAL(10,3) NOT NULL,
    "unit" "QuantityUnit" NOT NULL,
    "quantity_kg" DECIMAL(10,3) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "reference_price" DECIMAL(12,2) NOT NULL,
    "suggested_price" DECIMAL(12,2),
    "base_price" DECIMAL(12,2) NOT NULL,
    "current_price" DECIMAL(12,2) NOT NULL,
    "min_price" DECIMAL(12,2),
    "price_mode" "PriceMode" NOT NULL DEFAULT 'MANUAL',
    "photo_path" TEXT NOT NULL,
    "item_state" "ItemState" NOT NULL,
    "storage" "StorageType" NOT NULL,
    "storage_temp_c" DECIMAL(4,1) NOT NULL,
    "allergens" "Allergen"[],
    "prepared_at" TIMESTAMPTZ(3) NOT NULL,
    "published_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pickup_start" TIMESTAMPTZ(3) NOT NULL,
    "pickup_end" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "offers_delivery" BOOLEAN NOT NULL DEFAULT false,
    "donation_allowed" BOOLEAN NOT NULL DEFAULT false,
    "donated_at" TIMESTAMPTZ(3),
    "status" "LotStatus" NOT NULL DEFAULT 'AVAILABLE',

    CONSTRAINT "flash_lots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_changes" (
    "id" UUID NOT NULL,
    "lot_id" UUID NOT NULL,
    "old_price" DECIMAL(12,2),
    "new_price" DECIMAL(12,2) NOT NULL,
    "source" "PriceChangeSource" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scheduled_prices" (
    "id" UUID NOT NULL,
    "lot_id" UUID NOT NULL,
    "kind" "ScheduledPriceKind" NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3),
    "price" DECIMAL(12,2) NOT NULL,
    "status" "ScheduledPriceStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scheduled_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservations" (
    "id" UUID NOT NULL,
    "lot_id" UUID NOT NULL,
    "buyer_id" UUID NOT NULL,
    "method" "FulfillmentMethod" NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "agreed_price" DECIMAL(12,2) NOT NULL,
    "delivery_fee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "is_donation" BOOLEAN NOT NULL DEFAULT false,
    "status" "ReservationStatus" NOT NULL DEFAULT 'CONFIRMED',
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "qr_token" TEXT NOT NULL,
    "short_code" TEXT NOT NULL,
    "pickup_at" TIMESTAMPTZ(3),
    "handover_temp_c" DECIMAL(4,1),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_at" TIMESTAMPTZ(3),
    "picked_up_at" TIMESTAMPTZ(3),

    CONSTRAINT "reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_proofs" (
    "id" UUID NOT NULL,
    "reservation_id" UUID NOT NULL,
    "file_path" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'IN_REVIEW',
    "rejection_reason" TEXT,
    "uploaded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMPTZ(3),

    CONSTRAINT "payment_proofs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "receipts" (
    "id" UUID NOT NULL,
    "reservation_id" UUID NOT NULL,
    "number" SERIAL NOT NULL,
    "verification_token" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reception_checks" (
    "reservation_id" UUID NOT NULL,
    "weight_ok" BOOLEAN NOT NULL,
    "condition_ok" BOOLEAN NOT NULL,
    "note" TEXT,
    "photo_path" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reception_checks_pkey" PRIMARY KEY ("reservation_id")
);

-- CreateTable
CREATE TABLE "ratings" (
    "id" UUID NOT NULL,
    "reservation_id" UUID NOT NULL,
    "rater_id" UUID NOT NULL,
    "ratee_id" UUID NOT NULL,
    "weight_accuracy" INTEGER NOT NULL,
    "sanitary_state" INTEGER NOT NULL,
    "punctuality" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ratings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "impact_logs" (
    "id" UUID NOT NULL,
    "reservation_id" UUID NOT NULL,
    "food_saved_kg" DECIMAL(10,3) NOT NULL,
    "co2_avoided_kg" DECIMAL(10,3) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "seller_recovered_amount" DECIMAL(12,2) NOT NULL,
    "buyer_saved_amount" DECIMAL(12,2) NOT NULL,
    "donated" BOOLEAN NOT NULL DEFAULT false,
    "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "impact_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "params" JSONB NOT NULL DEFAULT '{}',
    "lot_id" UUID,
    "dedupe_key" TEXT,
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "businesses_email_key" ON "businesses"("email");

-- CreateIndex
CREATE INDEX "favorites_seller_id_idx" ON "favorites"("seller_id");

-- CreateIndex
CREATE INDEX "flash_lots_status_pickup_end_idx" ON "flash_lots"("status", "pickup_end");

-- CreateIndex
CREATE INDEX "flash_lots_seller_id_published_at_idx" ON "flash_lots"("seller_id", "published_at");

-- CreateIndex
CREATE INDEX "price_changes_lot_id_created_at_idx" ON "price_changes"("lot_id", "created_at");

-- CreateIndex
CREATE INDEX "scheduled_prices_status_starts_at_idx" ON "scheduled_prices"("status", "starts_at");

-- CreateIndex
CREATE INDEX "scheduled_prices_lot_id_idx" ON "scheduled_prices"("lot_id");

-- CreateIndex
CREATE UNIQUE INDEX "reservations_qr_token_key" ON "reservations"("qr_token");

-- CreateIndex
CREATE INDEX "reservations_lot_id_idx" ON "reservations"("lot_id");

-- CreateIndex
CREATE INDEX "reservations_buyer_id_created_at_idx" ON "reservations"("buyer_id", "created_at");

-- CreateIndex
CREATE INDEX "payment_proofs_reservation_id_idx" ON "payment_proofs"("reservation_id");

-- CreateIndex
CREATE UNIQUE INDEX "receipts_reservation_id_key" ON "receipts"("reservation_id");

-- CreateIndex
CREATE UNIQUE INDEX "receipts_number_key" ON "receipts"("number");

-- CreateIndex
CREATE UNIQUE INDEX "receipts_verification_token_key" ON "receipts"("verification_token");

-- CreateIndex
CREATE INDEX "ratings_ratee_id_idx" ON "ratings"("ratee_id");

-- CreateIndex
CREATE UNIQUE INDEX "ratings_reservation_id_rater_id_key" ON "ratings"("reservation_id", "rater_id");

-- CreateIndex
CREATE UNIQUE INDEX "impact_logs_reservation_id_key" ON "impact_logs"("reservation_id");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_dedupe_key_key" ON "notifications"("dedupe_key");

-- CreateIndex
CREATE INDEX "notifications_business_id_created_at_idx" ON "notifications"("business_id", "created_at");

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "flash_lots" ADD CONSTRAINT "flash_lots_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_changes" ADD CONSTRAINT "price_changes_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "flash_lots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_prices" ADD CONSTRAINT "scheduled_prices_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "flash_lots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "flash_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_proofs" ADD CONSTRAINT "payment_proofs_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reception_checks" ADD CONSTRAINT "reception_checks_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_rater_id_fkey" FOREIGN KEY ("rater_id") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_ratee_id_fkey" FOREIGN KEY ("ratee_id") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "impact_logs" ADD CONSTRAINT "impact_logs_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "reservations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ── Rules Prisma cannot express ────────────────────────────────────

-- A lot can only have one live reservation: last line of defence against double sale.
CREATE UNIQUE INDEX "reservations_one_active_per_lot" ON "reservations" ("lot_id")
  WHERE "status" IN ('PENDING_SELLER', 'CONFIRMED', 'IN_TRANSIT', 'COMPLETED');

ALTER TABLE "flash_lots"
  ADD CONSTRAINT "flash_lots_quantity_positive" CHECK ("quantity" > 0 AND "quantity_kg" > 0),
  ADD CONSTRAINT "flash_lots_window_order" CHECK ("pickup_start" < "pickup_end"),
  -- Price zero exists only for donations; a sale stays below the reference price.
  ADD CONSTRAINT "flash_lots_price_range" CHECK (
    "reference_price" > 0
    AND "base_price" > 0 AND "base_price" < "reference_price"
    AND "current_price" >= 0 AND "current_price" < "reference_price"
    AND ("current_price" > 0 OR "donated_at" IS NOT NULL)
    AND ("min_price" IS NULL OR ("min_price" > 0 AND "min_price" <= "base_price"))
  );

ALTER TABLE "ratings"
  ADD CONSTRAINT "ratings_score_range" CHECK (
    "weight_accuracy" BETWEEN 1 AND 5
    AND "sanitary_state" BETWEEN 1 AND 5
    AND "punctuality" BETWEEN 1 AND 5
  );
