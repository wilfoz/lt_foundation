// Forma do `ParsedRecord.data` de um documento FD (`FOUNDATION_PLAN`, entityType
// FOUNDATION_CATALOG). Um documento gera N registros, um por variante de tamanho
// (RN-216). O destino após aprovação é o `foundation-catalog` (RN-220) — fora do
// escopo desta change; aqui o payload apenas trafega até a fila de validação.
// Nomenclatura de tipo de fundação é por obra, sem enum fixo (RN-224).
export interface FoundationCatalogParsedData {
  // title_block — idêntico entre os registros do mesmo documento.
  foundationCode: string; // ex.: "TBE-N51CR-I"
  foundationTypeCode: string; // prefixo por obra — ex.: "TBE"
  towerType: string; // ex.: "N51CR"
  soilClass: string; // classe de solo romana do título (I/II/III)
  projectNumber: string;

  // Campos da linha (variam por sourceRowIndex).
  size: string; // ex.: "I", "II", "III"
  sourceRowIndex: number;
  H: number; // profundidade total (m)
  dShaft: number; // diâmetro do fuste (m)
  dBase?: number; // diâmetro da base alargada (m) — ausente se seção constante
  hBase?: number; // altura da base alargada (m)
  hSkirt?: number; // altura da saia/transição (m)
  volExcavation?: number; // volume de escavação (m³)
  volConcrete?: number; // volume de concreto (m³)
}
