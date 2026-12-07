import { TowerHeightSpec } from "../../domain/entities/tower-height-spec.entity";

// Chave de negócio da formação de alturas no catálogo da obra (design.md — "Chave
// de indexação `(workId, towerType, altura)`"). Catálogo por obra (RN-510).
export interface TowerHeightSpecKey {
  workId: string;
  towerType: string;
  totalHeight: number;
}

// Port outbound de persistência do `TowerHeightSpec`. O adapter concreto (Prisma)
// vive em infrastructure/ (task 4.3); a aplicação só conhece esta abstração.
export abstract class TowerHeightSpecRepository {
  abstract save(spec: TowerHeightSpec): Promise<TowerHeightSpec>;
  abstract findByKey(key: TowerHeightSpecKey): Promise<TowerHeightSpec | null>;
  abstract findByWork(workId: string): Promise<TowerHeightSpec[]>;
}
