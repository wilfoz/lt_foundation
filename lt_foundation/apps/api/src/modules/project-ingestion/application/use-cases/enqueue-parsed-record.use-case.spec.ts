import { BadRequestException } from "@nestjs/common";
import { EnqueueParsedRecordUseCase } from "./enqueue-parsed-record.use-case";
import {
  ReviewQueuePort,
  EnqueueReviewItemInput,
} from "../ports/review-queue.port";
import { IngestionParsedRecord } from "../ports/ingestion-parsed-record";

const reviewQueue = {
  enqueue: jest.fn(),
} as unknown as jest.Mocked<ReviewQueuePort>;

const record = (
  overrides: Partial<IngestionParsedRecord> = {},
): IngestionParsedRecord => ({
  entityType: "TOWER_STUB",
  data: { towerType: "N51SL", variants: [] },
  fields: [
    { key: "variants[0].geometry.top.x", confidence: 0.95 },
    { key: "variants[0].geometry.top.y", confidence: 0.4 },
  ],
  ...overrides,
});

describe("EnqueueParsedRecordUseCase", () => {
  const useCase = new EnqueueParsedRecordUseCase(reviewQueue);

  beforeEach(() => {
    jest.clearAllMocks();
    reviewQueue.enqueue.mockResolvedValue("ri-1");
  });

  it("cria ReviewItem com entityType, workId e data do ParsedRecord (RN-220)", async () => {
    const id = await useCase.execute({ workId: "work-1", record: record() });

    expect(id).toBe("ri-1");
    const arg = reviewQueue.enqueue.mock.calls[0][0] as EnqueueReviewItemInput;
    expect(arg).toMatchObject({
      workId: "work-1",
      entityType: "TOWER_STUB",
      data: { towerType: "N51SL", variants: [] },
    });
  });

  it("recusa enfileirar sem workId (catálogo por obra — RN-510)", async () => {
    await expect(
      useCase.execute({ workId: "", record: record() }),
    ).rejects.toThrow(BadRequestException);
    expect(reviewQueue.enqueue).not.toHaveBeenCalled();
  });

  it("marca needsReview nos campos de baixa confiança (RN-205)", async () => {
    await useCase.execute({ workId: "work-1", record: record() });

    const arg = reviewQueue.enqueue.mock.calls[0][0] as EnqueueReviewItemInput;
    const topX = arg.fields.find((f) => f.key.endsWith("top.x"))!;
    const topY = arg.fields.find((f) => f.key.endsWith("top.y"))!;
    expect(topX.needsReview).toBe(false); // 0.95 ≥ 0.6
    expect(topY.needsReview).toBe(true); // 0.4 < 0.6
  });

  it("o único destino é a fila (não registra no catálogo — RN-207)", async () => {
    // O use case não possui dependência de tower-catalog; o enfileiramento é o
    // único efeito. Garantia estrutural: só o port de fila é acionado.
    await useCase.execute({ workId: "work-1", record: record() });
    expect(reviewQueue.enqueue).toHaveBeenCalledTimes(1);
  });

  it("executeMany cria um ReviewItem por registro vinculado ao documento (RN-216)", async () => {
    reviewQueue.enqueue
      .mockResolvedValueOnce("ri-1")
      .mockResolvedValueOnce("ri-2");

    const ids = await useCase.executeMany({
      workId: "work-1",
      workDocumentId: "doc-9",
      records: [
        record({ entityType: "FOUNDATION_CATALOG" }),
        record({ entityType: "FOUNDATION_CATALOG" }),
      ],
    });

    expect(ids).toEqual(["ri-1", "ri-2"]);
    expect(reviewQueue.enqueue).toHaveBeenCalledTimes(2);
    const arg = reviewQueue.enqueue.mock.calls[0][0] as EnqueueReviewItemInput;
    expect(arg).toMatchObject({
      entityType: "FOUNDATION_CATALOG",
      workDocumentId: "doc-9",
    });
  });
});
