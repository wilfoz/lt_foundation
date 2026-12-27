// Estado mínimo de um WorkDocument para o pipeline de análise.
export interface WorkDocumentState {
  id: string;
  workId: string;
  fileName: string;
  storageKey: string | null;
  pipelineStatus: string;
}

// Port outbound do pipeline sobre o WorkDocument (caminho de obra). Abstrai a
// leitura do arquivo e as transições de pipelineStatus (UPLOADED → PROCESSING →
// PENDING_REVIEW / FAILED), mantendo o use case de análise independente do Prisma
// e do módulo `work`.
export abstract class WorkDocumentPipelinePort {
  abstract load(id: string): Promise<WorkDocumentState | null>;
  abstract readFile(storageKey: string): Promise<Buffer>;
  // Grava o documentType e o documentLabel derivados na classificação (RN-221).
  abstract setClassification(
    id: string,
    documentType: string,
    documentLabel: string,
  ): Promise<void>;
  abstract markProcessing(id: string): Promise<void>;
  abstract markPendingReview(id: string): Promise<void>;
  abstract markFailed(id: string, errorMessage: string): Promise<void>;
  // UNKNOWN: permanece UPLOADED, registra o motivo (V-203), aguarda classificação
  // manual (RN-209).
  abstract markUnknownPending(id: string, reason: string): Promise<void>;
}
