import { Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { PrismaReviewRepository } from "../../infrastructure/prisma-review.repository";
import {
  REVIEW_ITEM_APPROVED,
  ReviewItemApprovedEvent,
} from "../events/review-item-approved.event";

// Aprova um ReviewItem (RN-301) e publica o evento de aprovação para que os
// contextos interessados persistam o dado aprovado (RN-220/RN-207). A persistência
// no destino é desacoplada via evento de domínio — a validação não conhece os
// contextos consumidores.
@Injectable()
export class ApproveReviewItemUseCase {
  constructor(
    private readonly repo: PrismaReviewRepository,
    private readonly events: EventEmitter2,
  ) {}

  async execute(reviewItemId: string, userId: string) {
    const item = await this.repo.approve(reviewItemId, userId);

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
