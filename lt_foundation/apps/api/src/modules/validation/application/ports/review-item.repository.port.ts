// Outbound port do contexto `validation` para persistência de ReviewItem/ReviewField.
// Os use cases dependem desta abstração (não do adapter Prisma) para que a guarda de
// somente-leitura (RN-306) e a auditoria (RN-304) sejam testáveis com mock.

export interface OverrideReviewFieldInput {
  reviewItemId: string;
  key: string;
  humanValue: unknown;
  justification?: string;
  userId: string;
}

export interface InspectReviewFieldInput {
  reviewItemId: string;
  key: string;
  userId: string;
}

export interface RejectReviewItemInput {
  reviewItemId: string;
  userId: string;
  reason: string;
}

// Dados do item aprovado que o use case precisa para publicar o evento de
// aprovação (RN-220/RN-207). O adapter pode retornar campos adicionais.
export interface ApprovedReviewItem {
  id: string;
  workId: string;
  entityType: string;
  data: unknown;
}

export interface ReviewItemRepositoryPort {
  // Status atual do item (ReviewStatus) ou `null` se não existir.
  getStatus(reviewItemId: string): Promise<string | null>;
  // entityType do item (ReviewEntityType) ou `null` se não existir.
  getEntityType(reviewItemId: string): Promise<string | null>;
  overrideField(input: OverrideReviewFieldInput): Promise<void>;
  inspectField(input: InspectReviewFieldInput): Promise<void>;
  approve(reviewItemId: string, userId: string): Promise<ApprovedReviewItem>;
  reject(input: RejectReviewItemInput): Promise<{ id: string; status: string }>;
}

export const REVIEW_ITEM_REPOSITORY = Symbol("REVIEW_ITEM_REPOSITORY");
