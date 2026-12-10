import { Module } from "@nestjs/common";
import { PrismaService } from "../../shared/prisma.service";
import { AuthModule } from "../auth/auth.module";
import { PrismaReviewRepository } from "./infrastructure/prisma-review.repository";
import { REVIEW_ITEM_REPOSITORY } from "./application/ports/review-item.repository.port";
import { ApproveReviewItemUseCase } from "./application/use-cases/approve-review-item.use-case";
import { OverrideReviewFieldUseCase } from "./application/use-cases/override-review-field.use-case";
import { InspectReviewFieldUseCase } from "./application/use-cases/inspect-review-field.use-case";
import { RejectReviewItemUseCase } from "./application/use-cases/reject-review-item.use-case";
import { ValidationController } from "./presentation/validation.controller";

@Module({
  imports: [AuthModule],
  controllers: [ValidationController],
  providers: [
    PrismaService,
    PrismaReviewRepository,
    { provide: REVIEW_ITEM_REPOSITORY, useExisting: PrismaReviewRepository },
    ApproveReviewItemUseCase,
    OverrideReviewFieldUseCase,
    InspectReviewFieldUseCase,
    RejectReviewItemUseCase,
  ],
  exports: [PrismaReviewRepository],
})
export class ValidationModule {}
