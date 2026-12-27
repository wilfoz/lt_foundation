import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../../shared/prisma.service";
import {
  InspectReviewFieldInput,
  OverrideReviewFieldInput,
  RejectReviewItemInput,
  ReviewItemRepositoryPort,
} from "../application/ports/review-item.repository.port";

@Injectable()
export class PrismaReviewRepository implements ReviewItemRepositoryPort {
  constructor(private readonly prisma: PrismaService) {}

  async getStatus(reviewItemId: string): Promise<string | null> {
    const item = await this.prisma.reviewItem.findUnique({
      where: { id: reviewItemId },
      select: { status: true },
    });
    return item?.status ?? null;
  }

  async getEntityType(reviewItemId: string): Promise<string | null> {
    const item = await this.prisma.reviewItem.findUnique({
      where: { id: reviewItemId },
      select: { entityType: true },
    });
    return item?.entityType ?? null;
  }

  async findQueueByWork(workId: string) {
    return this.prisma.reviewItem.findMany({
      where: { workId, status: { in: ["PENDING", "IN_REVIEW"] } },
      include: {
        fields: {
          select: {
            id: true,
            key: true,
            needsReview: true,
            inspected: true,
            confidence: true,
            extractedValue: true,
            parsedValue: true,
            humanValue: true,
            overridden: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  async findById(id: string) {
    return this.prisma.reviewItem.findUnique({
      where: { id },
      include: {
        fields: {
          include: { auditEntries: { orderBy: { timestamp: "asc" } } },
        },
      },
    });
  }

  async setInReview(id: string) {
    return this.prisma.reviewItem.update({
      where: { id },
      data: { status: "IN_REVIEW" },
    });
  }

  async overrideField(input: OverrideReviewFieldInput): Promise<void> {
    const { reviewItemId, key, humanValue, justification, userId } = input;
    const field = await this.prisma.reviewField.findUniqueOrThrow({
      where: { reviewItemId_key: { reviewItemId, key } },
    });
    await this.prisma.reviewField.update({
      where: { id: field.id },
      data: {
        humanValue: humanValue as Prisma.InputJsonValue,
        overridden: true,
        inspected: true,
      },
    });
    // O valor anterior visível no painel é o valor final corrente
    // (humanValue ?? parsedValue): no 1º override ainda não há humanValue,
    // então a trilha deve registrar o parsedValue da IA, não `null`.
    const previousValue = field.humanValue ?? field.parsedValue;
    await this.prisma.reviewAuditEntry.create({
      data: {
        reviewFieldId: field.id,
        userId,
        action: "OVERRIDE",
        previousValue: previousValue as Prisma.InputJsonValue,
        newValue: humanValue as Prisma.InputJsonValue,
        justification,
      },
    });
  }

  async inspectField(input: InspectReviewFieldInput): Promise<void> {
    const { reviewItemId, key, userId } = input;
    const field = await this.prisma.reviewField.findUniqueOrThrow({
      where: { reviewItemId_key: { reviewItemId, key } },
    });
    await this.prisma.reviewField.update({
      where: { id: field.id },
      data: { inspected: true },
    });
    // Ação dedicada de inspeção (não é OVERRIDE nem decisão APPROVE/REJECT).
    await this.prisma.reviewAuditEntry.create({
      data: { reviewFieldId: field.id, userId, action: "INSPECT" },
    });
  }

  async approve(id: string, userId: string) {
    const item = await this.findById(id);
    if (!item) throw new Error("ReviewItem not found");
    const unreviewed = item.fields.filter((f) => f.needsReview && !f.inspected);
    if (unreviewed.length > 0)
      throw new Error(
        `Campos não inspecionados: ${unreviewed.map((f) => f.key).join(", ")}. (V-301)`,
      );
    return this.prisma.reviewItem.update({
      where: { id },
      data: {
        status: "APPROVED",
        reviewedById: userId,
        reviewedAt: new Date(),
      },
    });
  }

  async reject(
    input: RejectReviewItemInput,
  ): Promise<{ id: string; status: string }> {
    const { reviewItemId, userId, reason } = input;
    return this.prisma.reviewItem.update({
      where: { id: reviewItemId },
      data: {
        status: "REJECTED",
        reviewedById: userId,
        reviewedAt: new Date(),
        rejectionReason: reason,
      },
    });
  }

  async countPending(workId: string): Promise<number> {
    return this.prisma.reviewItem.count({
      where: { workId, status: { in: ["PENDING", "IN_REVIEW"] } },
    });
  }
}
