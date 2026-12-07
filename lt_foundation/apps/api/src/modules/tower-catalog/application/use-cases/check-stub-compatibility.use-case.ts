import { Injectable } from "@nestjs/common";
import { StubSpecKey, StubSpecRepository } from "../ports/stub-spec.repository";

// Resultado da verificação de compatibilidade stub×seção de fundação. `blocking`
// alimenta a validação de seleção de fundação (V-106/V-208/V-504): seção fora da
// faixa, stub ausente ou faixa desconhecida bloqueiam a emissão (RN-406/RN-512).
export interface StubCompatibilityResult {
  found: boolean;
  compatible?: boolean;
  blocking: boolean;
  reason?: string;
}

// Expõe a consulta de compatibilidade do stub para a seleção de fundação por
// perna/elemento. Mantém a regra no domínio (StubSpec.isSectionCompatible) e só
// orquestra a consulta por chave + a decisão de bloqueio.
@Injectable()
export class CheckStubCompatibilityUseCase {
  constructor(private readonly repository: StubSpecRepository) {}

  async execute(
    key: StubSpecKey,
    section: number,
  ): Promise<StubCompatibilityResult> {
    const spec = await this.repository.findByKey(key);
    if (!spec) {
      // Ausência ≠ zero: sem stub no catálogo, não se pode afirmar compatibilidade.
      return {
        found: false,
        blocking: true,
        reason:
          "Stub não encontrado no catálogo da obra para a chave informada",
      };
    }

    if (!spec.hasCompatibilityRange()) {
      return {
        found: true,
        blocking: true,
        reason: "Faixa de compatibilidade do stub desconhecida — exige revisão",
      };
    }

    const compatible = spec.isSectionCompatible(section);
    return {
      found: true,
      compatible,
      blocking: !compatible,
      reason: compatible
        ? undefined
        : "Seção da fundação fora da faixa de compatibilidade do stub",
    };
  }
}
