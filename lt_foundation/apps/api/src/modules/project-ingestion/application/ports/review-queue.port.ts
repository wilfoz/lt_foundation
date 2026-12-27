import { IngestionEntityType } from "./ingestion-parsed-record";

// Especificação de um campo revisável do ReviewItem (RN-205). `needsReview` já
// decidido pelo use case conforme o limite de confiança.
export interface ReviewFieldSpec {
  key: string;
  confidence: number;
  needsReview: boolean;
}

export interface EnqueueReviewItemInput {
  workId: string;
  entityType: IngestionEntityType;
  // ParsedRecord.data a ser consumido após a aprovação (RN-220).
  data: unknown;
  fields: ReviewFieldSpec[];
  // Documento de origem (vincula os N itens de um FD ao upload).
  workDocumentId?: string;
}

// Port outbound de enfileiramento na fila de validação. O adapter concreto (Prisma)
// cria o `ReviewItem` + `ReviewField`. Mantém a ingestão desacoplada do contexto
// `validation` (que só lê/aprova). Devolve o id do ReviewItem criado.
export abstract class ReviewQueuePort {
  abstract enqueue(input: EnqueueReviewItemInput): Promise<string>;
}
