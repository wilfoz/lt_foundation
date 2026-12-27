// Evento in-process emitido pelo módulo `work` ao concluir o upload de um
// WorkDocument. O pipeline de ingestão (project-ingestion) escuta e dispara a
// análise em background (RN-201). Definido em shared/ para não acoplar os módulos.
export const WORK_DOCUMENT_UPLOADED = "work-document.uploaded";

export interface WorkDocumentUploadedEvent {
  workDocumentId: string;
  workId: string;
  fileName: string;
  storageKey: string;
}
