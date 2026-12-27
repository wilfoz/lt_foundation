import {
  BadRequestException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ApproveReviewItemUseCase } from "./approve-review-item.use-case";
import { RejectReviewItemUseCase } from "./reject-review-item.use-case";
import { ReviewItemRepositoryPort } from "../ports/review-item.repository.port";
import { PrismaReviewRepository } from "../../infrastructure/prisma-review.repository";
import { SystemAuditLogRepositoryPort } from "../../../auth/application/ports/system-audit-log.repository.port";

const auditLog = {
  create: jest.fn(),
} as unknown as jest.Mocked<SystemAuditLogRepositoryPort>;

describe("Auditoria de decisão de ReviewItem (RN-304)", () => {
  beforeEach(() => jest.clearAllMocks());

  it("aprovar registra decisão APPROVE no SystemAuditLog", async () => {
    const repo = {
      getEntityType: jest.fn().mockResolvedValue("TOWER_STUB"),
      approve: jest.fn().mockResolvedValue({
        id: "ri-1",
        workId: "work-1",
        entityType: "TOWER_STUB",
        data: { towerType: "N51SL" },
      }),
    } as unknown as jest.Mocked<PrismaReviewRepository>;
    const events = { emitAsync: jest.fn().mockResolvedValue([]) } as any;

    const useCase = new ApproveReviewItemUseCase(repo, events, auditLog);
    await useCase.execute("ri-1", "u-1");

    expect(auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "u-1",
        action: "APPROVE",
        entityType: "ReviewItem",
        entityId: "ri-1",
      }),
    );
    expect(events.emitAsync).toHaveBeenCalled();
  });

  it("recusa aprovar FOUNDATION_CATALOG (persistência é follow-up — D6) sem aprovar nem auditar", async () => {
    const repo = {
      getEntityType: jest.fn().mockResolvedValue("FOUNDATION_CATALOG"),
      approve: jest.fn(),
    } as unknown as jest.Mocked<PrismaReviewRepository>;
    const events = { emitAsync: jest.fn() } as any;

    const useCase = new ApproveReviewItemUseCase(repo, events, auditLog);
    await expect(useCase.execute("ri-fd", "u-1")).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(repo.approve).not.toHaveBeenCalled();
    expect(auditLog.create).not.toHaveBeenCalled();
    expect(events.emitAsync).not.toHaveBeenCalled();
  });

  it("rejeitar registra decisão REJECT com motivo no SystemAuditLog", async () => {
    const repo = {
      reject: jest.fn().mockResolvedValue({ id: "ri-2", status: "REJECTED" }),
    } as unknown as jest.Mocked<ReviewItemRepositoryPort>;

    const useCase = new RejectReviewItemUseCase(repo, auditLog);
    await useCase.execute({
      reviewItemId: "ri-2",
      userId: "u-1",
      reason: "valor ilegível",
    });

    expect(repo.reject).toHaveBeenCalled();
    expect(auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "u-1",
        action: "REJECT",
        entityType: "ReviewItem",
        entityId: "ri-2",
        metadata: { reason: "valor ilegível" },
      }),
    );
  });

  it("rejeitar sem motivo falha com V-303 e não audita nem persiste", async () => {
    const repo = {
      reject: jest.fn(),
    } as unknown as jest.Mocked<ReviewItemRepositoryPort>;

    const useCase = new RejectReviewItemUseCase(repo, auditLog);
    await expect(
      useCase.execute({ reviewItemId: "ri-2", userId: "u-1", reason: "  " }),
    ).rejects.toThrow(BadRequestException);
    expect(repo.reject).not.toHaveBeenCalled();
    expect(auditLog.create).not.toHaveBeenCalled();
  });
});
