import { SelectFoundationForLegUseCase } from "./select-foundation-for-leg.use-case";
import { SelectFoundationForElementUseCase } from "./select-foundation-for-element.use-case";
import { TowerRepository } from "../ports/tower.repository";
import { FoundationCatalogRepository } from "../ports/foundation-catalog.repository";
import { StubCompatibilityChecker } from "../services/stub-compatibility.checker";
import {
  CheckStubCompatibilityUseCase,
  StubCompatibilityResult,
} from "../../../tower-catalog/application/use-cases/check-stub-compatibility.use-case";
import { Tower } from "../../domain/entities/tower.entity";
import { Angle } from "../../domain/value-objects/angle.vo";

const towerRepo: jest.Mocked<TowerRepository> = {
  findById: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  findAll: jest.fn(),
};
const catalogRepo: jest.Mocked<FoundationCatalogRepository> = {
  findById: jest.fn(),
  findByKind: jest.fn(),
  findByTypeCode: jest.fn(),
  findAll: jest.fn(),
};
const checkStub = {
  execute: jest.fn(),
} as unknown as jest.Mocked<CheckStubCompatibilityUseCase>;

// Checker real → também exercita o mapeamento de seção (caisson/footing).
const checker = new StubCompatibilityChecker(checkStub);

const compatible: StubCompatibilityResult = {
  found: true,
  compatible: true,
  blocking: false,
};
const outOfRange: StubCompatibilityResult = {
  found: true,
  compatible: false,
  blocking: true,
  reason: "Seção da fundação fora da faixa de compatibilidade do stub",
};

const makeSelfTower = () =>
  new Tower({
    id: "t1",
    type: "N5SSL",
    extension: 6,
    Hu: 21,
    classification: "SELF_SUPPORTING",
    deflectionAngle: new Angle(0, 0, 0),
  });

const makeGuyedTower = () =>
  new Tower({
    id: "t2",
    type: "N51CR",
    extension: 0,
    Hu: 37.5,
    classification: "GUYED",
    deflectionAngle: new Angle(0, 0, 0),
  });

describe("Seleção de fundação × compatibilidade de stub", () => {
  const legUseCase = new SelectFoundationForLegUseCase(
    towerRepo,
    catalogRepo,
    checker,
  );
  const elementUseCase = new SelectFoundationForElementUseCase(
    towerRepo,
    catalogRepo,
    checker,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    towerRepo.update.mockImplementation(async (t) => t);
  });

  it("caisson: usa o shaftDiameter como seção e aceita quando dentro da faixa (V-106)", async () => {
    towerRepo.findById.mockResolvedValue(makeSelfTower());
    catalogRepo.findById.mockResolvedValue({
      catalogRefId: "c1",
      kind: "CAISSON",
      typeCode: "TM",
      geometry: {
        shaftDiameter: 0.5,
        baseDiameter: 1.2,
        shaftHeight: 3,
        frustumHeight: 0.4,
        baseHeight: 0.8,
      },
    });
    checkStub.execute.mockResolvedValue(compatible);

    const result = await legUseCase.execute({
      towerId: "t1",
      legId: "A",
      foundationKind: "CAISSON",
      catalogRefId: "c1",
      workId: "work-1",
    });

    expect(checkStub.execute).toHaveBeenCalledWith(
      { workId: "work-1", towerType: "N5SSL", extension: "6", leg: "A" },
      0.5, // shaftDiameter
    );
    expect(result).toEqual(compatible);
  });

  it("footing: usa min(length,width) como seção; fora da faixa é bloqueante (V-106/V-208/V-504)", async () => {
    towerRepo.findById.mockResolvedValue(makeSelfTower());
    catalogRepo.findById.mockResolvedValue({
      catalogRefId: "f1",
      kind: "FOOTING",
      typeCode: "S",
      geometry: { length: 2.4, width: 1.8, height: 0.6 },
    });
    checkStub.execute.mockResolvedValue(outOfRange);

    const result = await legUseCase.execute({
      towerId: "t1",
      legId: "B",
      foundationKind: "FOOTING",
      catalogRefId: "f1",
      workId: "work-1",
    });

    expect(checkStub.execute).toHaveBeenCalledWith(
      expect.objectContaining({ leg: "B" }),
      1.8, // min(2.4, 1.8)
    );
    expect(result!.blocking).toBe(true);
    // A seleção é salva mesmo sendo bloqueante (marca, não rejeita).
    expect(towerRepo.update).toHaveBeenCalledTimes(1);
  });

  it("não verifica compatibilidade quando workId não é informado", async () => {
    towerRepo.findById.mockResolvedValue(makeSelfTower());
    catalogRepo.findById.mockResolvedValue({
      catalogRefId: "c1",
      kind: "CAISSON",
      typeCode: "TM",
      geometry: {
        shaftDiameter: 0.5,
        baseDiameter: 1.2,
        shaftHeight: 3,
        frustumHeight: 0.4,
        baseHeight: 0.8,
      },
    });

    const result = await legUseCase.execute({
      towerId: "t1",
      legId: "A",
      foundationKind: "CAISSON",
      catalogRefId: "c1",
    });

    expect(checkStub.execute).not.toHaveBeenCalled();
    expect(result).toBeUndefined();
  });

  it("elemento estaiado: propaga bloqueio de stub ausente/faixa desconhecida", async () => {
    towerRepo.findById.mockResolvedValue(makeGuyedTower());
    catalogRepo.findById.mockResolvedValue({
      catalogRefId: "c1",
      kind: "CAISSON",
      typeCode: "TM",
      geometry: {
        shaftDiameter: 0.6,
        baseDiameter: 1.2,
        shaftHeight: 3,
        frustumHeight: 0.4,
        baseHeight: 0.8,
      },
    });
    checkStub.execute.mockResolvedValue({
      found: false,
      blocking: true,
      reason: "Stub não encontrado no catálogo da obra para a chave informada",
    });

    const result = await elementUseCase.execute({
      towerId: "t2",
      elementId: "A",
      foundationKind: "CAISSON",
      catalogRefId: "c1",
      workId: "work-1",
    });

    expect(result!.blocking).toBe(true);
    expect(result!.found).toBe(false);
  });
});
