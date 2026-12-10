import { Inject, Injectable } from "@nestjs/common";
import {
  OverrideReviewFieldInput,
  REVIEW_ITEM_REPOSITORY,
  ReviewItemRepositoryPort,
} from "../ports/review-item.repository.port";
import { assertItemEditable } from "./assert-item-editable";

// Sobrescreve o valor de um ReviewField com justificativa opcional. Recusa itens
// decididos (RN-306/V-302) e delega a gravação + AuditEntry ao repositório (RN-304).
@Injectable()
export class OverrideReviewFieldUseCase {
  constructor(
    @Inject(REVIEW_ITEM_REPOSITORY)
    private readonly repo: ReviewItemRepositoryPort,
  ) {}

  async execute(input: OverrideReviewFieldInput): Promise<void> {
    await assertItemEditable(this.repo, input.reviewItemId);
    await this.repo.overrideField(input);
  }
}
