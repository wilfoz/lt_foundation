import { BadRequestException, NotFoundException } from "@nestjs/common";
import { ReviewItemRepositoryPort } from "../ports/review-item.repository.port";

// Guarda de somente-leitura (RN-306 / V-302): um ReviewItem decidido (APPROVED ou
// REJECTED) não aceita mais edição de campos. Lança NotFound se o item não existir.
export async function assertItemEditable(
  repo: ReviewItemRepositoryPort,
  reviewItemId: string,
): Promise<void> {
  const status = await repo.getStatus(reviewItemId);
  if (status === null)
    throw new NotFoundException("ReviewItem não encontrado.");
  if (status === "APPROVED" || status === "REJECTED")
    throw new BadRequestException(
      `Item ${status} é somente-leitura; edição não permitida. (V-302)`,
    );
}
