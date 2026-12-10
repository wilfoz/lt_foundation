import { Inject, Injectable } from "@nestjs/common";
import {
  InspectReviewFieldInput,
  REVIEW_ITEM_REPOSITORY,
  ReviewItemRepositoryPort,
} from "../ports/review-item.repository.port";
import { assertItemEditable } from "./assert-item-editable";

// Marca um ReviewField como inspecionado (sem alterar valor). Recusa itens decididos
// (RN-306/V-302) e registra AuditEntry de inspeção via repositório (RN-304).
@Injectable()
export class InspectReviewFieldUseCase {
  constructor(
    @Inject(REVIEW_ITEM_REPOSITORY)
    private readonly repo: ReviewItemRepositoryPort,
  ) {}

  async execute(input: InspectReviewFieldInput): Promise<void> {
    await assertItemEditable(this.repo, input.reviewItemId);
    await this.repo.inspectField(input);
  }
}
