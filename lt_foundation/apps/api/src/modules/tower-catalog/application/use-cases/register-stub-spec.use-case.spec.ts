import { BadRequestException } from "@nestjs/common";
import { RegisterStubSpecUseCase } from "./register-stub-spec.use-case";
import { StubSpecRepository } from "../ports/stub-spec.repository";
import { ParsedRecord, StubSpecPayload } from "../ports/parsed-record";
import { StubSpec } from "../../domain/entities/stub-spec.entity";

const repo: jest.Mocked<StubSpecRepository> = {
  save: jest.fn(),
  findByKey: jest.fn(),
  findByWork: jest.fn(),
};

const makePayload = (
  overrides: Partial<StubSpecPayload> = {},
): StubSpecPayload => ({
  workId: "work-1",
  towerType: "N5SSL",
  extension: "0",
  leg: "A",
  geometry: {
    top: { x: 4.69, y: 3.143 },
    base: { x: 4.779, y: 3.202 },
    segments: { A: 5.584, B: 3.418 },
  },
  compatibility: { minSection: 0.3, maxSection: 0.6 },
  ...overrides,
});

const makeRecord = (
  overrides: Partial<ParsedRecord<StubSpecPayload>> = {},
): ParsedRecord<StubSpecPayload> => ({
  reviewItemId: "ri-1",
  entityType: "TOWER_STUB",
  status: "APPROVED",
  payload: makePayload(),
  ...overrides,
});

describe("RegisterStubSpecUseCase", () => {
  const useCase = new RegisterStubSpecUseCase(repo);

  beforeEach(() => {
    jest.clearAllMocks();
    repo.save.mockImplementation(async (spec) => spec);
  });

  it("registra o StubSpec a partir de um ParsedRecord aprovado (RN-220)", async () => {
    const record = makeRecord();

    const saved = await useCase.execute(record);

    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(saved).toBeInstanceOf(StubSpec);
    expect(saved.workId).toBe("work-1");
    expect(saved.leg).toBe("A");
    expect(saved.geometry.segments.A).toBeCloseTo(5.584, 3);
    expect(saved.compatibility).toEqual({ minSection: 0.3, maxSection: 0.6 });
  });

  it("preserva ausência de segmento (ausência ≠ zero)", async () => {
    const record = makeRecord({
      payload: makePayload({
        geometry: {
          top: { x: 1, y: 1 },
          base: { x: 1, y: 1 },
          segments: { A: 2 },
        },
      }),
    });

    const saved = await useCase.execute(record);

    expect(saved.geometry.segments.A).toBe(2);
    expect(saved.geometry.segments.C).toBeUndefined();
  });

  it("aceita stub sem faixa de compatibilidade conhecida", async () => {
    const record = makeRecord({
      payload: makePayload({ compatibility: undefined }),
    });

    const saved = await useCase.execute(record);

    expect(saved.hasCompatibilityRange()).toBe(false);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it("rejeita ParsedRecord não aprovado e não persiste (RN-207/ADR 0004)", async () => {
    const record = makeRecord({ status: "PENDING" });

    await expect(useCase.execute(record)).rejects.toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it("rejeita ParsedRecord rejeitado pela validação humana e não persiste", async () => {
    const record = makeRecord({ status: "REJECTED" });

    await expect(useCase.execute(record)).rejects.toThrow(/RN-207/);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it("propaga erro de invariante de domínio em payload aprovado inválido e não persiste", async () => {
    const record = makeRecord({
      payload: makePayload({ workId: "" }),
    });

    await expect(useCase.execute(record)).rejects.toThrow(/workId/);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
