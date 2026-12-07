import { Injectable } from "@nestjs/common";
import { StubSpec } from "../../domain/entities/stub-spec.entity";
import { StubSpecKey, StubSpecRepository } from "../ports/stub-spec.repository";

// Consulta a geometria do stub pela chave de negócio (workId, towerType, extension,
// leg). Retorna `null` quando a combinação não existe — ausência é sinalizada
// explicitamente, nunca convertida em zero (RN-006; spec stub-spec).
@Injectable()
export class FindStubSpecUseCase {
  constructor(private readonly repository: StubSpecRepository) {}

  execute(key: StubSpecKey): Promise<StubSpec | null> {
    return this.repository.findByKey(key);
  }
}
