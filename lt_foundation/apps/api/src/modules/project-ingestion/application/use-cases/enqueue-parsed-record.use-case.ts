import { BadRequestException, Injectable } from "@nestjs/common";
import { ReviewQueuePort } from "../ports/review-queue.port";
import { IngestionParsedRecord } from "../ports/ingestion-parsed-record";

export interface EnqueueParsedRecordInput {
  workId: string;
  record: IngestionParsedRecord;
}

// Enfileira um ParsedRecord de ES-A0/ES-A1 na fila de validação da obra: cria o
// ReviewItem PENDING (entityType + data) e os campos revisáveis, marcando
// needsReview por baixa confiança (RN-205). Não registra no tower-catalog — a
// persistência no destino só ocorre após a aprovação humana (RN-207/RN-220).
@Injectable()
export class EnqueueParsedRecordUseCase {
  // Limite de baixa confiança (RN-205, padrão 0,6 — configurável).
  private readonly lowConfidenceThreshold = 0.6;

  constructor(private readonly reviewQueue: ReviewQueuePort) {}

  async execute(input: EnqueueParsedRecordInput): Promise<string> {
    if (!input.workId) {
      throw new BadRequestException(
        "workId é obrigatório para enfileirar (catálogo por obra — RN-510).",
      );
    }

    const fields = input.record.fields.map((f) => ({
      key: f.key,
      confidence: f.confidence,
      needsReview: f.confidence < this.lowConfidenceThreshold,
    }));

    return this.reviewQueue.enqueue({
      workId: input.workId,
      entityType: input.record.entityType,
      data: input.record.data,
      fields,
    });
  }
}
