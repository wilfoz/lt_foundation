import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import {
  WORK_DOCUMENT_UPLOADED,
  WorkDocumentUploadedEvent,
} from "../../../../shared/events/work-document-uploaded.event";
import { AnalyzeWorkDocumentUseCase } from "../../application/use-cases/analyze-work-document.use-case";

// Escuta o upload de um WorkDocument e dispara a análise em background (RN-201).
// Erros são tratados dentro do use case (transição a FAILED) — o listener apenas
// registra o que escapar.
@Injectable()
export class WorkDocumentUploadedListener {
  private readonly logger = new Logger(WorkDocumentUploadedListener.name);

  constructor(private readonly analyze: AnalyzeWorkDocumentUseCase) {}

  @OnEvent(WORK_DOCUMENT_UPLOADED)
  async handle(event: WorkDocumentUploadedEvent): Promise<void> {
    try {
      await this.analyze.execute(event.workDocumentId);
    } catch (err) {
      this.logger.error(
        `Falha não tratada ao analisar WorkDocument ${event.workDocumentId}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }
}
