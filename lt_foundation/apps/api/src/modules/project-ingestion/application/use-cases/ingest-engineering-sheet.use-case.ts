import { BadRequestException, Injectable } from "@nestjs/common";
import {
  DocumentClassifierService,
  EngineeringDocumentType,
} from "../../domain/services/document-classifier.service";
import { EngineeringSheetParser } from "../../domain/services/engineering-sheet.parser";
import { EnqueueParsedRecordUseCase } from "./enqueue-parsed-record.use-case";
import {
  ExtractedStubSheet,
  ExtractedHeightSheet,
} from "../ports/extracted-sheet";

export interface IngestEngineeringSheetInput {
  // Escopo da obra (explícito) — o ReviewItem é por obra (RN-510).
  workId: string;
  filename: string;
  // Override manual do documentType (prevalece sobre o hint do filename).
  documentTypeOverride?: EngineeringDocumentType;
  // Campos já extraídos da prancha (OCR/Roboflow atrás do port — fora do escopo).
  sheet: ExtractedStubSheet | ExtractedHeightSheet;
}

export interface IngestEngineeringSheetResult {
  documentType: EngineeringDocumentType;
  reviewItemId: string;
  alerts: string[];
}

// Orquestra o fluxo de ingestão de uma prancha ES-A0/ES-A1: classifica (RN-214) →
// parseia (RN-204) → enfileira o ReviewItem na validação (RN-205/RN-207/RN-220).
@Injectable()
export class IngestEngineeringSheetUseCase {
  constructor(
    private readonly classifier: DocumentClassifierService,
    private readonly parser: EngineeringSheetParser,
    private readonly enqueue: EnqueueParsedRecordUseCase,
  ) {}

  async execute(
    input: IngestEngineeringSheetInput,
  ): Promise<IngestEngineeringSheetResult> {
    const { documentType, alerts } = this.classifier.classify(
      input.filename,
      input.documentTypeOverride,
    );

    if (documentType === "UNKNOWN") {
      // Sem classificação não há parser a selecionar (RN-209/RN-214).
      throw new BadRequestException(
        "documentType não classificado para o documento — informe o override manual (RN-214).",
      );
    }

    const record = this.parser.parse(documentType, input.sheet);
    const reviewItemId = await this.enqueue.execute({
      workId: input.workId,
      record,
    });

    return { documentType, reviewItemId, alerts };
  }
}
