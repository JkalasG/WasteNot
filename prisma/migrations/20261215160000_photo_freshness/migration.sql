-- CreateEnum
CREATE TYPE "Freshness" AS ENUM ('FRESH', 'AGING', 'SPOILED');

-- AlterTable
ALTER TABLE "flash_lots" ADD COLUMN     "freshness" "Freshness",
ADD COLUMN     "freshness_model" TEXT,
ADD COLUMN     "freshness_score" DOUBLE PRECISION,
ADD COLUMN     "urgency_boost" INTEGER NOT NULL DEFAULT 0;
