import { Injectable } from "@nestjs/common";
import { TowerHeightSpec } from "../../domain/entities/tower-height-spec.entity";
import {
  TowerHeightSpecKey,
  TowerHeightSpecRepository,
} from "../ports/tower-height-spec.repository";

// Consulta a formação de alturas pela chave de negócio (workId, towerType,
// totalHeight). Retorna `null` quando a altura não existe no catálogo da obra —
// ausência sinalizada explicitamente, nunca convertida em zero (RN-006).
@Injectable()
export class FindTowerHeightSpecUseCase {
  constructor(private readonly repository: TowerHeightSpecRepository) {}

  execute(key: TowerHeightSpecKey): Promise<TowerHeightSpec | null> {
    return this.repository.findByKey(key);
  }
}
