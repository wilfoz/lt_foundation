import { StubCompatibilityValidationService } from "./stub-compatibility-validation.service";
import { StubCompatibilityChecker } from "./stub-compatibility.checker";
import { ValidationService } from "../../domain/services/validation.service";
import { CheckStubCompatibilityUseCase } from "../../../tower-catalog/application/use-cases/check-stub-compatibility.use-case";
import { Tower } from "../../domain/entities/tower.entity";
import { Angle } from "../../domain/value-objects/angle.vo";
import { CaissonFoundation } from "../../domain/entities/foundation.entity";

const checkStub = {
  execute: jest.fn(),
} as unknown as jest.Mocked<CheckStubCompatibilityUseCase>;

const service = new StubCompatibilityValidationService(
  new StubCompatibilityChecker(checkStub),
);

const caisson = () =>
  new CaissonFoundation(
    {
      shaftDiameter: 0.5,
      baseDiameter: 1.2,
      shaftHeight: 3,
      frustumHeight: 0.4,
      baseHeight: 0.8,
    },
    "c1",
  );

const makeSelfTowerWithFoundation = () => {
  const tower = new Tower({
    id: "t1",
    type: "N5SSL",
    extension: 6,
    Hu: 21,
    classification: "SELF_SUPPORTING",
    deflectionAngle: new Angle(0, 0, 0),
  });
  tower.getLeg("A")!.foundation = caisson();
  return tower;
};

describe("StubCompatibilityValidationService", () => {
  beforeEach(() => jest.clearAllMocks());

  it("gera validação BLOCKING por perna com seção fora da faixa (V-106)", async () => {
    checkStub.execute.mockResolvedValue({
      found: true,
      compatible: false,
      blocking: true,
      reason: "Seção da fundação fora da faixa de compatibilidade do stub",
    });

    const results = await service.collect(
      "work-1",
      makeSelfTowerWithFoundation(),
    );

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      id: "V-106",
      severity: "BLOCKING",
      elementId: "A",
    });
  });

  it("não gera validação quando a seção é compatível", async () => {
    checkStub.execute.mockResolvedValue({
      found: true,
      compatible: true,
      blocking: false,
    });

    const results = await service.collect(
      "work-1",
      makeSelfTowerWithFoundation(),
    );

    expect(results).toHaveLength(0);
  });

  it("validação bloqueante de stub barra a emissão no gate (V-016)", async () => {
    checkStub.execute.mockResolvedValue({
      found: false,
      blocking: true,
      reason: "Stub não encontrado no catálogo da obra para a chave informada",
    });

    const results = await service.collect(
      "work-1",
      makeSelfTowerWithFoundation(),
    );
    const validationService = new ValidationService();

    expect(() => validationService.assertEmissionAllowed(results)).toThrow(
      /EMISSION_BLOCKED/,
    );
  });

  it("ignora pernas/elementos sem fundação selecionada", async () => {
    const tower = new Tower({
      id: "t1",
      type: "N5SSL",
      extension: 6,
      Hu: 21,
      classification: "SELF_SUPPORTING",
      deflectionAngle: new Angle(0, 0, 0),
    });

    const results = await service.collect("work-1", tower);

    expect(checkStub.execute).not.toHaveBeenCalled();
    expect(results).toHaveLength(0);
  });
});
