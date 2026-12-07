import { StubSpec } from "../../domain/entities/stub-spec.entity";

// Chave de negócio do stub no catálogo da obra (design.md — "Chave de indexação
// `(workId, towerType, extensão, pé)`"). Catálogo por obra (RN-510).
export interface StubSpecKey {
  workId: string;
  towerType: string;
  extension: string;
  leg: string;
}

// Port outbound de persistência do `StubSpec`. O adapter concreto (Prisma) vive em
// infrastructure/ (task 4.3); o domínio/aplicação só conhece esta abstração.
export abstract class StubSpecRepository {
  abstract save(spec: StubSpec): Promise<StubSpec>;
  abstract findByKey(key: StubSpecKey): Promise<StubSpec | null>;
  abstract findByWork(workId: string): Promise<StubSpec[]>;
}
