import {
  Inject,
  Injectable,
  UnprocessableEntityException,
} from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import {
  REVIEW_ITEM_REPOSITORY,
  ReviewItemRepositoryPort,
} from "../ports/review-item.repository.port";
import {
  REVIEW_ITEM_APPROVED,
  ReviewItemApprovedEvent,
} from "../events/review-item-approved.event";
import {
  SYSTEM_AUDIT_LOG_REPOSITORY,
  SystemAuditLogRepositoryPort,
} from "../../../auth/application/ports/system-audit-log.repository.port";

// Aprova um ReviewItem (RN-301) e publica o evento de aprovação para que os
// contextos interessados persistam o dado aprovado (RN-220/RN-207). A persistência
// no destino é desacoplada via evento de domínio — a validação não conhece os
// contextos consumidores. A decisão de aprovação é auditada (RN-304).
@Injectable()
export class ApproveReviewItemUseCase {
  constructor(
    @Inject(REVIEW_ITEM_REPOSITORY)
    private readonly repo: ReviewItemRepositoryPort,
    private readonly events: EventEmitter2,
    @Inject(SYSTEM_AUDIT_LOG_REPOSITORY)
    private readonly auditLog: SystemAuditLogRepositoryPort,
  ) {}

  async execute(reviewItemId: string, userId: string) {
    // Guarda D6: a persistência de FOUNDATION_CATALOG no foundation-catalog ainda
    // não está disponível (follow-up — RN-220). Aprovar sem destino deixaria o
    // dado aprovado sem efeito (no-op silencioso) — recusa explicitamente antes de
    // marcar APPROVED, para o item permanecer revisável.
    const entityType = await this.repo.getEntityType(reviewItemId);
    if (entityType === "FOUNDATION_CATALOG") {
      throw new UnprocessableEntityException(
        "Aprovação de FOUNDATION_CATALOG indisponível: a persistência no foundation-catalog ainda não foi implementada (RN-220). O item permanece na fila.",
      );
    }

    const item = await this.repo.approve(reviewItemId, userId);

    await this.auditLog.create({
      userId,
      action: "APPROVE",
      entityType: "ReviewItem",
      entityId: item.id,
    });

    const event: ReviewItemApprovedEvent = {
      reviewItemId: item.id,
      workId: item.workId,
      entityType: item.entityType,
      data: item.data ?? null,
    };
    // emitAsync aguarda os listeners assíncronos (persistência no destino).
    await this.events.emitAsync(REVIEW_ITEM_APPROVED, event);

    return item;
  }
}
