// Contrato de ENTRADA do parser: campos/linhas de tabela já extraídos de uma prancha
// de engenharia, com a confiança (OCR) por valor numérico. A extração em si
// (OCR/Roboflow) fica atrás do port e é fora do escopo desta change (ver design.md).

export type StubSegmentLabel =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I";

// Valor numérico extraído + sua confiança [0,1] (RN-205).
export interface Measured {
  value: number;
  confidence: number;
}

// ── ES-A0 (STUB_DRAWING) ──────────────────────────────────────────────────────

export interface ExtractedStubRow {
  extension: string;
  leg: string;
  top: { x: Measured; y: Measured };
  base: { x: Measured; y: Measured };
  // Segmentos declarados na prancha; ausência de um segmento é distinta de zero.
  segments?: Partial<Record<StubSegmentLabel, Measured>>;
  compatibility?: { minSection: Measured; maxSection: Measured };
}

export interface ExtractedStubSheet {
  towerType: string;
  rows: ExtractedStubRow[];
}

// ── ES-A1 (HEIGHT_FORMATION) ──────────────────────────────────────────────────

export interface ExtractedHeightRow {
  totalHeight: Measured;
  // Composição do mastro: módulo → quantidade (mapa aberto por tipo de torre).
  modules?: Record<string, Measured>;
  // Seed teórico A/B/C/D/H/L (estaiada); ausente em autoportante.
  stayLocation?: {
    a: Measured;
    b: Measured;
    c: Measured;
    d: Measured;
    h: Measured;
    stayLength: Measured;
  };
}

export interface ExtractedHeightSheet {
  towerType: string;
  rows: ExtractedHeightRow[];
  // Nº de linhas da tabela de locação de estais/mastros extraída (V-214).
  locationTableRowCount: number;
}

// ── FD (FOUNDATION_PLAN) ──────────────────────────────────────────────────────

// Uma variante de tamanho (linha da tabela de dimensões). Dimensões opcionais
// ausentes ≠ zero (RN — ausência é estado de primeira classe).
export interface ExtractedFoundationRow {
  size: string;
  H: Measured; // profundidade total (m)
  dShaft: Measured; // diâmetro do fuste (m)
  dBase?: Measured; // diâmetro da base alargada (m) — nulo se seção constante
  hBase?: Measured; // altura da base alargada (m)
  hSkirt?: Measured; // altura da saia/transição (m)
  volExcavation?: Measured; // volume de escavação (m³)
  volConcrete?: Measured; // volume de concreto (m³)
}

export interface ExtractedFoundationSheet {
  // Campos do title_block (compartilhados entre as linhas do mesmo documento).
  foundationCode: string; // ex.: "TBE-N51CR-I"
  foundationTypeCode: string; // prefixo por obra (RN-224) — ex.: "TBE"
  towerType: string; // ex.: "N51CR"
  soilClass: string; // romano do título (I/II/III) — validado no parser (V-211)
  projectNumber: string;
  rows: ExtractedFoundationRow[];
}
