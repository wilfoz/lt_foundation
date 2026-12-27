import { Module } from "@nestjs/common";
import { MulterModule } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { PrismaService } from "../../shared/prisma.service";
import { FoundationDesignModule } from "../foundation-design/foundation-design.module";

// Domain services
import { DataNormalizerService } from "./domain/services/data-normalizer.service";
import { DocumentClassifierService } from "./domain/services/document-classifier.service";
import { EngineeringSheetParser } from "./domain/services/engineering-sheet.parser";
import { FoundationPlanParser } from "./domain/services/foundation-plan.parser";
import { FilenameMetadataService } from "./domain/services/filename-metadata.service";

// Application ports (abstract tokens)
import { DocumentStoragePort } from "./application/ports/document-storage.port";
import { DocumentParserPort } from "./application/ports/document-parser.port";
import { DocumentAiPort } from "./application/ports/document-ai.port";
import { ProjectDocumentRepository } from "./application/ports/project-document.repository";
import { ExtractedDataRepository } from "./application/ports/extracted-data.repository";
import { ReviewQueuePort } from "./application/ports/review-queue.port";
import { OcrSheetExtractionPort } from "./application/ports/ocr-sheet-extraction.port";
import { WorkDocumentPipelinePort } from "./application/ports/work-document-pipeline.port";

// Use cases
import { UploadProjectDocumentUseCase } from "./application/use-cases/upload-project-document.use-case";
import { ExtractProjectDataUseCase } from "./application/use-cases/extract-project-data.use-case";
import { ValidateExtractedDataUseCase } from "./application/use-cases/validate-extracted-data.use-case";
import { CommitExtractedDataUseCase } from "./application/use-cases/commit-extracted-data.use-case";
import { EnqueueParsedRecordUseCase } from "./application/use-cases/enqueue-parsed-record.use-case";
import { IngestEngineeringSheetUseCase } from "./application/use-cases/ingest-engineering-sheet.use-case";
import { AnalyzeWorkDocumentUseCase } from "./application/use-cases/analyze-work-document.use-case";

// Infrastructure adapters
import { LocalFileStorageAdapter } from "./infrastructure/storage/local-file-storage.adapter";
import { XlsParserAdapter } from "./infrastructure/parsers/xls-parser.adapter";
import { PdfParserAdapter } from "./infrastructure/parsers/pdf-parser.adapter";
import { CompositeDocumentParserAdapter } from "./infrastructure/parsers/composite-document-parser.adapter";
import { DoctrHttpAdapter } from "./infrastructure/ocr/doctr-http.adapter";
import { OcrSheetExtractionAdapter } from "./infrastructure/ocr/ocr-sheet-extraction.adapter";
import { PrismaProjectDocumentRepository } from "./infrastructure/persistence/prisma-project-document.repository";
import { PrismaWorkDocumentPipelineAdapter } from "./infrastructure/persistence/prisma-work-document-pipeline.adapter";
import { PrismaExtractedDataRepository } from "./infrastructure/persistence/prisma-extracted-data.repository";
import { PrismaReviewQueueAdapter } from "./infrastructure/persistence/prisma-review-queue.adapter";

// Presentation
import { ProjectIngestionController } from "./presentation/controllers/project-ingestion.controller";
import { WorkDocumentUploadedListener } from "./presentation/listeners/work-document-uploaded.listener";

@Module({
  imports: [
    FoundationDesignModule,
    MulterModule.register({ storage: memoryStorage() }),
  ],
  controllers: [ProjectIngestionController],
  providers: [
    PrismaService,
    DataNormalizerService,
    DocumentClassifierService,
    EngineeringSheetParser,
    FoundationPlanParser,
    FilenameMetadataService,
    XlsParserAdapter,
    PdfParserAdapter,
    WorkDocumentUploadedListener,
    { provide: DocumentStoragePort, useClass: LocalFileStorageAdapter },
    { provide: DocumentParserPort, useClass: CompositeDocumentParserAdapter },
    { provide: DocumentAiPort, useClass: DoctrHttpAdapter },
    { provide: OcrSheetExtractionPort, useClass: OcrSheetExtractionAdapter },
    {
      provide: WorkDocumentPipelinePort,
      useClass: PrismaWorkDocumentPipelineAdapter,
    },
    {
      provide: ProjectDocumentRepository,
      useClass: PrismaProjectDocumentRepository,
    },
    {
      provide: ExtractedDataRepository,
      useClass: PrismaExtractedDataRepository,
    },
    { provide: ReviewQueuePort, useClass: PrismaReviewQueueAdapter },
    UploadProjectDocumentUseCase,
    ExtractProjectDataUseCase,
    ValidateExtractedDataUseCase,
    CommitExtractedDataUseCase,
    EnqueueParsedRecordUseCase,
    IngestEngineeringSheetUseCase,
    AnalyzeWorkDocumentUseCase,
  ],
})
export class ProjectIngestionModule {}
