import { EventEmitter2 } from "@nestjs/event-emitter";
import { WorkDocumentController } from "./work-document.controller";
import { PrismaWorkDocumentRepository } from "../../infrastructure/prisma-work-document.repository";
import { WORK_DOCUMENT_UPLOADED } from "../../../../shared/events/work-document-uploaded.event";

const createdDoc = {
  id: "doc-1",
  fileName: "LT-L-GERAL-ES-A1-3009-1_-_N51CR_-_Formação.PDF",
  fileType: "PDF" as const,
  storageKey: "doc-1.pdf",
  pipelineStatus: "UPLOADED" as const,
  uploadedAt: new Date(0),
};

const repo = {
  create: jest.fn().mockResolvedValue(createdDoc),
  findByWorkId: jest.fn(),
  findForReprocess: jest.fn(),
} as unknown as jest.Mocked<PrismaWorkDocumentRepository>;

const file = {
  mimetype: "application/pdf",
  originalname: "LT-L-GERAL-ES-A1-3009-1_-_N51CR_-_Formação.PDF",
  buffer: Buffer.from("x"),
} as Express.Multer.File;

describe("WorkDocumentController (upload)", () => {
  it("emite o evento de upload e devolve o documento sem aguardar a análise (RN-201)", async () => {
    const events = new EventEmitter2();
    const emitSpy = jest.spyOn(events, "emit");
    const controller = new WorkDocumentController(repo, events);

    const result = await controller.upload("work-1", file, {
      sub: "user-1",
    } as never);

    expect(result).toBe(createdDoc);
    expect(emitSpy).toHaveBeenCalledWith(WORK_DOCUMENT_UPLOADED, {
      workDocumentId: "doc-1",
      workId: "work-1",
      fileName: createdDoc.fileName,
      storageKey: "doc-1.pdf",
    });
  });

  it("list expõe pipelineStatus, documentLabel, errorMessage e os reviewItems (8.1)", async () => {
    const row = {
      id: "doc-1",
      fileName: "x.pdf",
      fileType: "PDF",
      pipelineStatus: "PENDING_REVIEW",
      documentType: "HEIGHT_FORMATION",
      documentLabel: "Composição de Altura - N51CR",
      errorMessage: null,
      uploadedAt: new Date(0),
      reviewItems: [
        { id: "ri-1", status: "PENDING", entityType: "TOWER_HEIGHT" },
      ],
    };
    (repo.findByWorkId as jest.Mock).mockResolvedValue([row]);
    const controller = new WorkDocumentController(repo, new EventEmitter2());

    const result = await controller.list("work-1");
    expect(result).toEqual([row]);
  });

  it("reprocessar emite o evento de análise para o documento (8.2)", async () => {
    (repo.findForReprocess as jest.Mock).mockResolvedValue({
      id: "doc-9",
      workId: "work-1",
      fileName: "y.pdf",
      storageKey: "doc-9.pdf",
    });
    const events = new EventEmitter2();
    const emitSpy = jest.spyOn(events, "emit");
    const controller = new WorkDocumentController(repo, events);

    const result = await controller.reprocess("doc-9");

    expect(result).toEqual({ status: "reprocessing", documentId: "doc-9" });
    expect(emitSpy).toHaveBeenCalledWith(WORK_DOCUMENT_UPLOADED, {
      workDocumentId: "doc-9",
      workId: "work-1",
      fileName: "y.pdf",
      storageKey: "doc-9.pdf",
    });
  });
});
