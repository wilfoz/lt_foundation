import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { TowerRepository } from "../ports/tower.repository";
import { SpreadsheetExporterPort } from "../ports/spreadsheet-exporter.port";
import { RunFoundationCalculationUseCase } from "./run-foundation-calculation.use-case";
import { ValidationService } from "../../domain/services/validation.service";
import { StubCompatibilityValidationService } from "../services/stub-compatibility-validation.service";

export interface EmitSpreadsheetInput {
  towerId: string;
  format: "XLSX" | "PDF";
  draft: boolean;
  // Escopo da obra: habilita a validação bloqueante de compatibilidade de stub no
  // gate de emissão (V-106/V-208/V-504). Sem workId, mantém apenas as validações locais.
  workId?: string;
}

@Injectable()
export class EmitSpreadsheetUseCase {
  private readonly validationService = new ValidationService();

  constructor(
    private readonly towerRepository: TowerRepository,
    private readonly spreadsheetExporter: SpreadsheetExporterPort,
    private readonly runCalculation: RunFoundationCalculationUseCase,
    private readonly stubValidation: StubCompatibilityValidationService,
  ) {}

  async execute(input: EmitSpreadsheetInput) {
    const tower = await this.towerRepository.findById(input.towerId);
    if (!tower) throw new NotFoundException(`Tower ${input.towerId} not found`);

    // Emissão final exige o escopo da obra para que o gate de compatibilidade de
    // stub (V-106/V-208/V-504) seja efetivamente avaliado — não pode ser contornado.
    if (!input.draft && !input.workId) {
      throw new BadRequestException(
        "workId é obrigatório para a emissão final (gate de compatibilidade de stub — V-016).",
      );
    }

    const calculation = await this.runCalculation.execute(input.towerId);

    // Compatibilidade de stub entra no gate como validação bloqueante (V-016).
    const stubValidations = input.workId
      ? await this.stubValidation.collect(input.workId, tower)
      : [];
    const validations = [...calculation.validations, ...stubValidations];

    if (!input.draft) {
      this.validationService.assertEmissionAllowed(validations);
    }

    return this.spreadsheetExporter.export(
      tower,
      { ...calculation, validations },
      input.draft,
    );
  }
}
