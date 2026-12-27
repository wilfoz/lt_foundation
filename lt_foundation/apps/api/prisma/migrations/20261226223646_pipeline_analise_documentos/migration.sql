-- AlterEnum
ALTER TYPE "ReviewEntityType" ADD VALUE 'FOUNDATION_CATALOG';

-- AlterTable
ALTER TABLE "review_items" ADD COLUMN     "workDocumentId" TEXT;

-- AlterTable
ALTER TABLE "work_documents" ADD COLUMN     "documentLabel" TEXT,
ADD COLUMN     "documentType" TEXT,
ADD COLUMN     "errorMessage" TEXT;

-- AddForeignKey
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_workDocumentId_fkey" FOREIGN KEY ("workDocumentId") REFERENCES "work_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
