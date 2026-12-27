import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../../../shared/prisma.service";
import {
  ReviewQueuePort,
  EnqueueReviewItemInput,
} from "../../application/ports/review-queue.port";

// Adapter Prisma do ReviewQueuePort: cria o ReviewItem PENDING (com `data` e
// `entityType`) e os ReviewField da fila de validação da obra. O valor de cada
// campo vive em `ReviewItem.data`; `ReviewField` é a superfície de revisão (key +
// needsReview — RN-205).
@Injectable()
export class PrismaReviewQueueAdapter extends ReviewQueuePort {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async enqueue(input: EnqueueReviewItemInput): Promise<string> {
    const item = await this.prisma.reviewItem.create({
      data: {
        workId: input.workId,
        entityType: input.entityType,
        status: "PENDING",
        workDocumentId: input.workDocumentId,
        data: input.data as Prisma.InputJsonValue,
        fields: {
          create: input.fields.map((f) => ({
            key: f.key,
            // O valor canônico está em ReviewItem.data; o campo guarda o rastro.
            extractedValue: "",
            confidence: f.confidence,
            needsReview: f.needsReview,
          })),
        },
      },
    });
    return item.id;
  }
}
