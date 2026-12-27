import * as fs from "fs/promises";
import * as os from "os";
import * as path from "path";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../../../../shared/prisma.service";
import {
  PostgresTestContext,
  seedWork,
  startPostgres,
} from "../../../../tower-catalog/infrastructure/persistence/__integration__/postgres-testcontainer";
import { AnalyzeWorkDocumentUseCase } from "../analyze-work-document.use-case";
import { EnqueueParsedRecordUseCase } from "../enqueue-parsed-record.use-case";
import { DocumentClassifierService } from "../../../domain/services/document-classifier.service";
import { FilenameMetadataService } from "../../../domain/services/filename-metadata.service";
import { EngineeringSheetParser } from "../../../domain/services/engineering-sheet.parser";
import { FoundationPlanParser } from "../../../domain/services/foundation-plan.parser";
import { DoctrHttpAdapter } from "../../../infrastructure/ocr/doctr-http.adapter";
import { OcrSheetExtractionAdapter } from "../../../infrastructure/ocr/ocr-sheet-extraction.adapter";
import { PrismaReviewQueueAdapter } from "../../../infrastructure/persistence/prisma-review-queue.adapter";
import { PrismaWorkDocumentPipelineAdapter } from "../../../infrastructure/persistence/prisma-work-document-pipeline.adapter";

// Task 9.1 — integração ponta a ponta do pipeline contra Postgres real + ocr-service
// docTR. Condicionado (RN da tarefa): só roda quando E2E_PIPELINE_PDF aponta para um
// PDF ES-A1 real e OCR_SERVICE_URL (padrão http://localhost:8100) está no ar. Pulado
// por padrão para não quebrar o gate/CI.
const pdfPath = process.env["E2E_PIPELINE_PDF"];
const run = pdfPath ? describe : describe.skip;

run("AnalyzeWorkDocumentUseCase (integração, ES-A1)", () => {
  let ctx: PostgresTestContext;
  let useCase: AnalyzeWorkDocumentUseCase;
  let prisma: PrismaService;
  let uploadDir: string;
  let workId: string;

  beforeAll(async () => {
    ctx = await startPostgres();
    prisma = ctx.prisma as unknown as PrismaService;
    workId = await seedWork(prisma, "pipeline");

    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), "lt-uploads-"));
    process.env["UPLOAD_DIR"] = uploadDir;

    const config = {
      get: (k: string, d?: string) => process.env[k] ?? d,
    } as unknown as ConfigService;

    const extraction = new OcrSheetExtractionAdapter(
      new DoctrHttpAdapter(config),
    );
    useCase = new AnalyzeWorkDocumentUseCase(
      new PrismaWorkDocumentPipelineAdapter(prisma),
      new DocumentClassifierService(),
      new FilenameMetadataService(),
      extraction,
      new EngineeringSheetParser(),
      new FoundationPlanParser(),
      new EnqueueParsedRecordUseCase(new PrismaReviewQueueAdapter(prisma)),
    );
  }, 120_000);

  afterAll(async () => {
    await ctx?.stop();
  });

  it("upload → OCR → PENDING_REVIEW com ReviewItem e documentLabel", async () => {
    const storageKey = "es-a1.pdf";
    await fs.copyFile(pdfPath!, path.join(uploadDir, storageKey));

    const doc = await prisma.workDocument.create({
      data: {
        workId,
        fileName:
          "LT-L-GERAL-ES-A1-3009-1_-_N51CR_-_Formação das Alturas e Locações.PDF",
        fileType: "PDF",
        storageKey,
        uploadedById: "tester",
      },
    });

    await useCase.execute(doc.id);

    const updated = await prisma.workDocument.findUnique({
      where: { id: doc.id },
    });
    expect(updated?.pipelineStatus).toBe("PENDING_REVIEW");
    expect(updated?.documentLabel).toBe("Composição de Altura - N51CR");

    const items = await prisma.reviewItem.findMany({
      where: { workDocumentId: doc.id },
    });
    expect(items.length).toBeGreaterThanOrEqual(1);
    expect(items[0].entityType).toBe("TOWER_HEIGHT");
  }, 120_000);
});
