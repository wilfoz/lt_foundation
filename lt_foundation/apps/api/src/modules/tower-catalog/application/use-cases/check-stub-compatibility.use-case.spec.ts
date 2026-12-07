import { CheckStubCompatibilityUseCase } from "./check-stub-compatibility.use-case";
import { StubSpecRepository } from "../ports/stub-spec.repository";
import { StubSpec } from "../../domain/entities/stub-spec.entity";
import { StubGeometryVO } from "../../domain/value-objects/stub-geometry.vo";

const repo: jest.Mocked<StubSpecRepository> = {
  save: jest.fn(),
  findByKey: jest.fn(),
  findByWork: jest.fn(),
};

const key = { workId: "work-1", towerType: "N5SSL", extension: "0", leg: "A" };

const makeSpec = (compatibility?: { minSection: number; maxSection: number }) =>
  new StubSpec({
    ...key,
    geometry: new StubGeometryVO({ top: { x: 1, y: 1 }, base: { x: 1, y: 1 } }),
    compatibility,
  });

describe("CheckStubCompatibilityUseCase", () => {
  const useCase = new CheckStubCompatibilityUseCase(repo);

  beforeEach(() => jest.clearAllMocks());

  it("não bloqueia quando a seção está dentro da faixa (V-106)", async () => {
    repo.findByKey.mockResolvedValue(
      makeSpec({ minSection: 0.3, maxSection: 0.6 }),
    );

    const result = await useCase.execute(key, 0.48);

    expect(result).toMatchObject({
      found: true,
      compatible: true,
      blocking: false,
    });
  });

  it("marca bloqueante quando a seção está fora da faixa (V-106/V-208/V-504)", async () => {
    repo.findByKey.mockResolvedValue(
      makeSpec({ minSection: 0.3, maxSection: 0.6 }),
    );

    const result = await useCase.execute(key, 0.9);

    expect(result.compatible).toBe(false);
    expect(result.blocking).toBe(true);
    expect(result.reason).toMatch(/fora da faixa/);
  });

  it("marca bloqueante quando o stub não existe no catálogo (ausência ≠ zero)", async () => {
    repo.findByKey.mockResolvedValue(null);

    const result = await useCase.execute(key, 0.48);

    expect(result).toMatchObject({ found: false, blocking: true });
  });

  it("marca bloqueante quando a faixa de compatibilidade é desconhecida", async () => {
    repo.findByKey.mockResolvedValue(makeSpec(undefined));

    const result = await useCase.execute(key, 0.48);

    expect(result).toMatchObject({ found: true, blocking: true });
    expect(result.reason).toMatch(/desconhecida/);
  });
});
