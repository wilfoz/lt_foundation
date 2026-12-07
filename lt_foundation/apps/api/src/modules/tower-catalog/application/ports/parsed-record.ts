import { Point2D } from "@lt/shared-dtos";
import { StubSegments } from "../../domain/value-objects/stub-geometry.vo";
import { MastModules } from "../../domain/value-objects/mast-composition.vo";
import { StubCompatibility } from "../../domain/entities/stub-spec.entity";

// Contrato de dados que o parser de ingestão produz para o `tower-catalog` e que
// os use cases consomem. Formaliza a saída de `STUB_DRAWING` (ES-A0) e
// `HEIGHT_FORMATION` (ES-A1) sem acoplar o domínio ao pipeline (design.md — Decisions).

// Status de revisão humana do item (espelha ReviewStatus do contexto de validação).
// Persistência só é permitida em APPROVED (RN-207/ADR 0004).
export type ReviewStatus = "PENDING" | "IN_REVIEW" | "APPROVED" | "REJECTED";

// Tipos de entidade de ingestão endereçadas a este catálogo (spec 25). A tradução
// para o enum físico do Prisma é responsabilidade do grupo de ingestão (tasks 5.x).
export type TowerCatalogEntityType = "TOWER_STUB" | "TOWER_HEIGHT";

// Registro extraído e parseado, acompanhado do veredito da validação humana. O
// `payload` carrega os dados já normalizados que originam a entidade de catálogo.
export interface ParsedRecord<TPayload> {
  reviewItemId: string;
  entityType: TowerCatalogEntityType;
  status: ReviewStatus;
  payload: TPayload;
}

// Dados de um stub conforme declarados na prancha ES-A0 (cotas topo/base, segmentos
// A–I). Ausência de segmento é distinta de zero (StubSegments é parcial).
export interface StubSpecPayload {
  workId: string;
  towerType: string;
  extension: string;
  leg: string;
  geometry: {
    top: Point2D;
    base: Point2D;
    segments?: StubSegments;
  };
  compatibility?: StubCompatibility;
}

// Dados de formação de alturas conforme a prancha ES-A1 (composição do mastro e,
// em estaiadas, seed teórico A/B/C/D/H/L). `stayLocation` ausente em autoportante.
export interface TowerHeightSpecPayload {
  workId: string;
  towerType: string;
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
}
