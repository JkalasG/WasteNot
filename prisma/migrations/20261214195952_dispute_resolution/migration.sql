-- AlterTable
ALTER TABLE "reception_checks" ADD COLUMN     "resolution" TEXT,
ADD COLUMN     "resolved_at" TIMESTAMPTZ(3);
