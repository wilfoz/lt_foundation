import { BadRequestException } from "@nestjs/common";
import { RegisterTowerHeightSpecUseCase } from "./register-tower-height-spec.use-case";
import { TowerHeightSpecRepository } from "../ports/tower-height-spec.repository";
import { ParsedRecord, TowerHeightSpecPayload } from "../ports/parsed-record";
import { TowerHeightSpec } from "../../domain/entities/tower-height-spec.entity";

const repo: jest.Mocked<TowerHeightSpecRepository> = {
  save: jest.fn(),
  findByKey: jest.fn(),
  findByWork: jest.fn(),
};

const makePayload = (
  overrides: Partial<TowerHeightSpecPayload> = {},
): TowerHeightSpecPayload => ({
  workId: "work-1",
  towerType: "N51CR",
  totalHeight: 37.5,
  composition: { modules: { "TRONCO SUPERIOR": 1, "EXTENSAO 4,5m": 2 } },
  stayLocation: {
    a: 12000,
    b: 9000,
    c: 6000,
    d: 3000,
    h: 39000,
    stayLength: 41000,
  },
  ...overrides,
});

const makeRecord = (
  overrides: Partial<ParsedRecord<TowerHeightSpecPayload>> = {},
): ParsedRecord<TowerHeightSpecPayload> => ({
  reviewItemId: "ri-2",
  entityType: "TOWER_HEIGHT",
  status: "APPROVED",
  payload: makePayload(),
  ...overrides,
});

describe("RegisterTowerHeightSpecUseCase", () => {
  const useCase = new RegisterTowerHeightSpecUseCase(repo);

  beforeEach(() => {
    jest.clearAllMocks();
    repo.save.mockImplementation(async (spec) => spec);
  });

  it("registra o TowerHeightSpec a partir de um ParsedRecord aprovado (RN-220)", async () => {
    const saved = await useCase.execute(makeRecord());

    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(saved).toBeInstanceOf(TowerHeightSpec);
    expect(saved.totalHeight).toBe(37.5);
    expect(saved.composition.quantityOf("TRONCO SUPERIOR")).toBe(1);
  });

  it("marca o seed de estai como THEORETICAL e não consumível como locação final (RN-208/RN-209)", async () => {
    const saved = await useCase.execute(makeRecord());

    expect(saved.hasStayLocation()).toBe(true);
    expect(saved.theoreticalStayLocation().status).toBe("THEORETICAL");
    expect(saved.isUsableAsFinalLocation()).toBe(false);
  });

  it("aceita torre autoportante sem seed de estai (ausente ≠ zero)", async () => {
    const saved = await useCase.execute(
      makeRecord({ payload: makePayload({ stayLocation: undefined }) }),
    );

    expect(saved.hasStayLocation()).toBe(false);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it("rejeita ParsedRecord não aprovado e não persiste (RN-207/ADR 0004)", async () => {
    await expect(
      useCase.execute(makeRecord({ status: "IN_REVIEW" })),
    ).rejects.toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it("propaga erro de invariante de domínio em payload aprovado inválido e não persiste", async () => {
    await expect(
      useCase.execute(makeRecord({ payload: makePayload({ totalHeight: 0 }) })),
    ).rejects.toThrow(/altura total/);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
