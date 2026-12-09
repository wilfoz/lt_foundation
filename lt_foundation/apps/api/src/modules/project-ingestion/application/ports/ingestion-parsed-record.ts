import type {
  StubDrawingParsedData,
  HeightFormationParsedData,
} from "../../../tower-catalog/application/ports/parsed-data";

// ParsedRecord de ingestão (spec 25): o `data` segue o contrato publicado pelo
// `tower-catalog` (fonte de verdade — type-only import). O enfileiramento o guarda
// em `ReviewItem.data` e cria os `ReviewField` a partir de `fields`.

export type TowerCatalogEntityType = "TOWER_STUB" | "TOWER_HEIGHT";

// Campo extraído com sua confiança, para marcar `needsReview` (RN-205). `key` é o
// caminho estável dentro de `data` (ex.: "variants[0].geometry.top.x").
export interface ParsedField {
  key: string;
  confidence: number;
}

export interface IngestionParsedRecord {
  entityType: TowerCatalogEntityType;
  data: StubDrawingParsedData | HeightFormationParsedData;
  fields: ParsedField[];
}
