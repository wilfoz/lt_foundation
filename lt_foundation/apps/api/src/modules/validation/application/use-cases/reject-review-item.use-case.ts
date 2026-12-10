import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import {
  REVIEW_ITEM_REPOSITORY,
  RejectReviewItemInput,
  ReviewItemRepositoryPort,
} from "../ports/review-item.repository.port";
import {
  SYSTEM_AUDIT_LOG_REPOSITORY,
  SystemAuditLogRepositoryPort,
} from "../../../auth/application/ports/system-audit-log.repository.port";

// Rejeita um ReviewItem exigindo motivo (V-303), descarta o ParsedRecord (não persiste
// no domínio — RN-303) e registra a decisão na trilha de auditoria (RN-304).
@Injectable()
export class RejectReviewItemUseCase {
  constructor(
    @Inject(REVIEW_ITEM_REPOSITORY)
    private readonly repo: ReviewItemRepositoryPort,
    @Inject(SYSTEM_AUDIT_LOG_REPOSITORY)
    private readonly auditLog: SystemAuditLogRepositoryPort,
  ) {}

  async execute(input: RejectReviewItemInput) {
    if (!input.reason?.trim())
      throw new BadRequestException(
        "Motivo de rejeição é obrigatório. (V-303)",
      );

    const item = await this.repo.reject(input);

    await this.auditLog.create({
      userId: input.userId,
      action: "REJECT",
      entityType: "ReviewItem",
      entityId: item.id,
      metadata: { reason: input.reason },
    });

    return item;
  }
}
