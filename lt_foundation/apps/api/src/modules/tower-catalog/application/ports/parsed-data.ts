import { Point2D } from "@lt/shared-dtos";
import { StubSegments } from "../../domain/value-objects/stub-geometry.vo";
import { MastModules } from "../../domain/value-objects/mast-composition.vo";
import { StubCompatibility } from "../../domain/entities/stub-spec.entity";

// Forma do `ParsedRecord.data` que a ingestão entrega ao `tower-catalog` após
// aprovação (RN-220). Um documento gera N variantes (uma por pé/extensão); o
// `workId` chega pelo evento de aprovação, não no payload. Este é o contrato desta
// change (derivado de ES-A0/ES-A1 em VALIDACAO-CONTEXTO-TECNICA-V1), não o schema
// legado da spec 25 §9.3 (ver design.md — Integração).

// Dados de stub de um documento `STUB_DRAWING` (ES-A0, entityType TOWER_STUB).
export interface StubDrawingParsedData {
  towerType: string;
  variants: Array<{
    extension: string;
    leg: string;
    geometry: {
      top: Point2D;
      base: Point2D;
      segments?: StubSegments;
    };
    compatibility?: StubCompatibility;
  }>;
}

// Dados de formação de alturas de um documento `HEIGHT_FORMATION` (ES-A1,
// entityType TOWER_HEIGHT).
export interface HeightFormationParsedData {
  towerType: string;
  variants: Array<{
    totalHeight: number;
    composition: {
      modules?: MastModules;
    };
    stayLocation?: {
      a: number;
      b: number;
      c: number;
      d: number;
      h: number;
      stayLength: number;
    };
  }>;
  // Nº de linhas da tabela de locação de estais/mastros extraída (V-214): 0 → alerta.
  locationTableRowCount?: number;
}
