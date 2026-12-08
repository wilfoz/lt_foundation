import { BadRequestException } from "@nestjs/common";
import { EmitSpreadsheetUseCase } from "./emit-spreadsheet.use-case";
import { TowerRepository } from "../ports/tower.repository";
import { SpreadsheetExporterPort } from "../ports/spreadsheet-exporter.port";
import { RunFoundationCalculationUseCase } from "./run-foundation-calculation.use-case";
import { StubCompatibilityValidationService } from "../services/stub-compatibility-validation.service";
import { Tower } from "../../domain/entities/tower.entity";
import { Angle } from "../../domain/value-objects/angle.vo";

const towerRepo = {
  findById: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  findAll: jest.fn(),
} as unknown as jest.Mocked<TowerRepository>;
const exporter = {
  export: jest.fn(),
} as unknown as jest.Mocked<SpreadsheetExporterPort>;
const runCalc = {
  execute: jest.fn(),
} as unknown as jest.Mocked<RunFoundationCalculationUseCase>;
const stubValidation = {
  collect: jest.fn(),
} as unknown as jest.Mocked<StubCompatibilityValidationService>;

const tower = () =>
  new Tower({
    id: "t1",
    type: "N5SSL",
    extension: 0,
    Hu: 21,
    classification: "SELF_SUPPORTING",
    deflectionAngle: new Angle(0, 0, 0),
  });

describe("EmitSpreadsheetUseCase (gate de compatibilidade de stub)", () => {
  const useCase = new EmitSpreadsheetUseCase(
    towerRepo,
    exporter,
    runCalc,
    stubValidation,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    towerRepo.findById.mockResolvedValue(tower());
    runCalc.execute.mockResolvedValue({ validations: [] } as any);
    exporter.export.mockResolvedValue({
      filename: "f.xlsx",
      buffer: Buffer.from(""),
    } as any);
    stubValidation.collect.mockResolvedValue([]);
  });

  it("exige workId na emissão final (não pode contornar o gate V-016)", async () => {
    await expect(
      useCase.execute({ towerId: "t1", format: "XLSX", draft: false }),
    ).rejects.toThrow(BadRequestException);
    expect(exporter.export).not.toHaveBeenCalled();
  });

  it("bloqueia a emissão quando a compatibilidade de stub é bloqueante", async () => {
    stubValidation.collect.mockResolvedValue([
      {
        id: "V-106",
        severity: "BLOCKING",
        message: "stub incompatível",
        elementId: "A",
      },
    ]);

    await expect(
      useCase.execute({
        towerId: "t1",
        format: "XLSX",
        draft: false,
        workId: "work-1",
      }),
    ).rejects.toThrow(/EMISSION_BLOCKED/);
    expect(exporter.export).not.toHaveBeenCalled();
  });

  it("emite quando compatível (workId informado, sem bloqueantes)", async () => {
    await useCase.execute({
      towerId: "t1",
      format: "XLSX",
      draft: false,
      workId: "work-1",
    });
    expect(stubValidation.collect).toHaveBeenCalledWith(
      "work-1",
      expect.any(Tower),
    );
    expect(exporter.export).toHaveBeenCalledTimes(1);
  });

  it("rascunho (draft) não exige workId nem bloqueia", async () => {
    await useCase.execute({ towerId: "t1", format: "XLSX", draft: true });
    expect(exporter.export).toHaveBeenCalledTimes(1);
  });
});
