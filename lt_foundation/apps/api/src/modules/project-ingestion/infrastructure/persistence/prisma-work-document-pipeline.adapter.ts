import { Injectable } from "@nestjs/common";
import * as fs from "fs/promises";
import * as path from "path";
import { PrismaService } from "../../../../shared/prisma.service";
import {
  WorkDocumentPipelinePort,
  WorkDocumentState,
} from "../../application/ports/work-document-pipeline.port";

// Diretório dos uploads de obra (mesmo do PrismaWorkDocumentRepository).
const UPLOAD_DIR = process.env["UPLOAD_DIR"] ?? "./uploads/obras";

// Adapter Prisma do WorkDocumentPipelinePort: lê o arquivo do storage de obras e
// aplica as transições de pipelineStatus do WorkDocument.
@Injectable()
export class PrismaWorkDocumentPipelineAdapter extends WorkDocumentPipelinePort {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async load(id: string): Promise<WorkDocumentState | null> {
    const doc = await this.prisma.workDocument.findUnique({ where: { id } });
    if (!doc) return null;
    return {
      id: doc.id,
      workId: doc.workId,
      fileName: doc.fileName,
      storageKey: doc.storageKey,
      pipelineStatus: doc.pipelineStatus,
    };
  }

  async readFile(storageKey: string): Promise<Buffer> {
    return fs.readFile(path.join(UPLOAD_DIR, storageKey));
  }

  async setClassification(
    id: string,
    documentType: string,
    documentLabel: string,
  ): Promise<void> {
    await this.prisma.workDocument.update({
      where: { id },
      data: { documentType, documentLabel },
    });
  }

  async markProcessing(id: string): Promise<void> {
    await this.prisma.workDocument.update({
      where: { id },
      data: { pipelineStatus: "PROCESSING", errorMessage: null },
    });
  }

  async markPendingReview(id: string): Promise<void> {
    await this.prisma.workDocument.update({
      where: { id },
      data: { pipelineStatus: "PENDING_REVIEW", errorMessage: null },
    });
  }

  async markFailed(id: string, errorMessage: string): Promise<void> {
    await this.prisma.workDocument.update({
      where: { id },
      data: { pipelineStatus: "FAILED", errorMessage },
    });
  }

  async markUnknownPending(id: string, reason: string): Promise<void> {
    // Permanece UPLOADED (aguardando classificação manual — RN-209).
    await this.prisma.workDocument.update({
      where: { id },
      data: {
        pipelineStatus: "UPLOADED",
        documentType: "UNKNOWN",
        errorMessage: reason,
      },
    });
  }
}
