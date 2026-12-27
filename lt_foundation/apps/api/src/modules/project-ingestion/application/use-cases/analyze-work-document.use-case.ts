import { Injectable, Logger } from "@nestjs/common";
import {
  WorkDocumentPipelinePort,
  WorkDocumentState,
} from "../ports/work-document-pipeline.port";
import {
  DocumentClassifierService,
  EngineeringDocumentType,
} from "../../domain/services/document-classifier.service";
import { FilenameMetadataService } from "../../domain/services/filename-metadata.service";
import { EngineeringSheetParser } from "../../domain/services/engineering-sheet.parser";
import { FoundationPlanParser } from "../../domain/services/foundation-plan.parser";
import { EnqueueParsedRecordUseCase } from "./enqueue-parsed-record.use-case";
import {
  OcrSheetExtractionPort,
  SheetMetadata,
} from "../ports/ocr-sheet-extraction.port";
import {
  ExtractedStubSheet,
  ExtractedHeightSheet,
  ExtractedFoundationSheet,
} from "../ports/extracted-sheet";
import { IngestionParsedRecord } from "../ports/ingestion-parsed-record";

// Orquestra a análise de um WorkDocument (caminho de obra): classifica (RN-214) →
// deriva o label (RN-221) → extrai por OCR → parseia → enfileira na validação,
// governando pipelineStatus (UPLOADED → PROCESSING → PENDING_REVIEW/FAILED). Nada
// persiste no destino sem aprovação humana (RN-207).
@Injectable()
export class AnalyzeWorkDocumentUseCase {
  private readonly logger = new Logger(AnalyzeWorkDocumentUseCase.name);
  // Tentativas em falha de extração/parse antes de FAILED (RN-212).
  private readonly maxAttempts = 3;

  constructor(
    private readonly pipeline: WorkDocumentPipelinePort,
    private readonly classifier: DocumentClassifierService,
    private readonly metadata: FilenameMetadataService,
    private readonly extraction: OcrSheetExtractionPort,
    private readonly engineeringParser: EngineeringSheetParser,
    private readonly foundationParser: FoundationPlanParser,
    private readonly enqueue: EnqueueParsedRecordUseCase,
  ) {}

  async execute(workDocumentId: string): Promise<void> {
    const doc = await this.pipeline.load(workDocumentId);
    if (!doc) return;

    const { documentType } = this.classifier.classify(doc.fileName);
    const label = this.metadata.deriveLabel(documentType, doc.fileName);
    await this.pipeline.setClassification(workDocumentId, documentType, label);

    // UNKNOWN bloqueia a análise (RN-209/V-203): permanece UPLOADED.
    if (documentType === "UNKNOWN") {
      await this.pipeline.markUnknownPending(
        workDocumentId,
        "V-203: documentType não classificado — informe a classificação manual.",
      );
      return;
    }

    if (!doc.storageKey) {
      await this.pipeline.markFailed(
        workDocumentId,
        "Arquivo do documento não encontrado (storageKey ausente).",
      );
      return;
    }

    await this.pipeline.markProcessing(workDocumentId);

    try {
      const records = await this.runWithRetry(() =>
        this.analyze(doc, documentType),
      );
      await this.enqueue.executeMany({
        workId: doc.workId,
        workDocumentId,
        records,
      });
      await this.pipeline.markPendingReview(workDocumentId);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.pipeline.markFailed(workDocumentId, message);
    }
  }

  private async analyze(
    doc: WorkDocumentState,
    documentType: EngineeringDocumentType,
  ): Promise<IngestionParsedRecord[]> {
    const buffer = await this.pipeline.readFile(doc.storageKey!);
    const meta: SheetMetadata =
      documentType === "FOUNDATION_PLAN"
        ? {
            towerType: this.metadata.towerType(doc.fileName),
            foundation: this.metadata.foundationMeta(doc.fileName),
          }
        : { towerType: this.metadata.towerType(doc.fileName) };

    const sheet = await this.extraction.extract({
      buffer,
      filename: doc.fileName,
      documentType,
      metadata: meta,
    });

    if (documentType === "FOUNDATION_PLAN") {
      return this.foundationParser.parse(sheet as ExtractedFoundationSheet);
    }
    const record = this.engineeringParser.parse(
      documentType,
      sheet as ExtractedStubSheet | ExtractedHeightSheet,
    );
    return [record];
  }

  private async runWithRetry<T>(fn: () => Promise<T>): Promise<T> {
    let lastErr: unknown;
    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastErr = err;
        this.logger.warn(
          `Análise falhou (tentativa ${attempt}/${this.maxAttempts}): ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }
    throw lastErr;
  }
}
