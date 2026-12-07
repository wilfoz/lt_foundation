// Evento de domínio emitido pelo contexto `validation` quando um ReviewItem é
// aprovado. Contextos interessados (ex.: tower-catalog para TOWER_STUB/TOWER_HEIGHT)
// escutam e persistem o dado aprovado (RN-220), mantendo os contextos desacoplados.
export const REVIEW_ITEM_APPROVED = "review-item.approved";

export interface ReviewItemApprovedEvent {
  reviewItemId: string;
  workId: string;
  // ReviewEntityType (string) — o listener filtra o que lhe interessa.
  entityType: string;
  // Payload parseado aprovado (ParsedRecord.data). `null` quando não houve
  // extração estruturada associada ao item.
  data: unknown;
}
