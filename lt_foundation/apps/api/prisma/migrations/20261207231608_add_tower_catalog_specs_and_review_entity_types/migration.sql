-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ReviewEntityType" ADD VALUE 'TOWER_STUB';
ALTER TYPE "ReviewEntityType" ADD VALUE 'TOWER_HEIGHT';

-- AlterTable
ALTER TABLE "review_items" ADD COLUMN     "data" JSONB;

-- CreateTable
CREATE TABLE "stub_spec" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "towerType" TEXT NOT NULL,
    "extension" TEXT NOT NULL,
    "leg" TEXT NOT NULL,
    "geometry" JSONB NOT NULL,
    "compatibility" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stub_spec_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tower_height_spec" (
    "id" TEXT NOT NULL,
    "workId" TEXT NOT NULL,
    "towerType" TEXT NOT NULL,
    "totalHeight" DECIMAL(8,2) NOT NULL,
    "composition" JSONB NOT NULL,
    "stayLocation" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tower_height_spec_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "stub_spec_workId_towerType_extension_leg_key" ON "stub_spec"("workId", "towerType", "extension", "leg");

-- CreateIndex
CREATE UNIQUE INDEX "tower_height_spec_workId_towerType_totalHeight_key" ON "tower_height_spec"("workId", "towerType", "totalHeight");

-- AddForeignKey
ALTER TABLE "stub_spec" ADD CONSTRAINT "stub_spec_workId_fkey" FOREIGN KEY ("workId") REFERENCES "works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tower_height_spec" ADD CONSTRAINT "tower_height_spec_workId_fkey" FOREIGN KEY ("workId") REFERENCES "works"("id") ON DELETE CASCADE ON UPDATE CASCADE;
