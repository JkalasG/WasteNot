-- AlterTable
ALTER TABLE "flash_lots" ADD COLUMN     "locked_by_id" UUID,
ADD COLUMN     "locked_price" DECIMAL(12,2),
ADD COLUMN     "locked_until" TIMESTAMPTZ(3);
