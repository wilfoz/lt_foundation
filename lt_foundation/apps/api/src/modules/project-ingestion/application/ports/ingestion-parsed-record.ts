import type {
  StubDrawingParsedData,
  HeightFormationParsedData,
} from "../../../tower-catalog/application/ports/parsed-data";
import type { FoundationCatalogParsedData } from "./foundation-catalog-parsed-data";

// ParsedRecord de ingestão (spec 25): o `data` segue o contrato publicado pelo
// `tower-catalog` (ES-A0/ES-A1) ou o contrato local de `foundation-catalog` (FD).
// O enfileiramento o guarda em `ReviewItem.data` e cria os `ReviewField` a partir
// de `fields`.

export type TowerCatalogEntityType = "TOWER_STUB" | "TOWER_HEIGHT";

// entityType suportado pela ingestão (inclui FD → FOUNDATION_CATALOG, RN-220).
export type IngestionEntityType = TowerCatalogEntityType | "FOUNDATION_CATALOG";

// Campo extraído com sua confiança, para marcar `needsReview` (RN-205). `key` é o
// caminho estável dentro de `data` (ex.: "variants[0].geometry.top.x").
export interface ParsedField {
  key: string;
  confidence: number;
}

export interface IngestionParsedRecord {
  entityType: IngestionEntityType;
  data:
    | StubDrawingParsedData
    | HeightFormationParsedData
    | FoundationCatalogParsedData;
  fields: ParsedField[];
}
