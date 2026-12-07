import { FindTowerHeightSpecUseCase } from "./find-tower-height-spec.use-case";
import { TowerHeightSpecRepository } from "../ports/tower-height-spec.repository";
import { TowerHeightSpec } from "../../domain/entities/tower-height-spec.entity";
import { MastCompositionVO } from "../../domain/value-objects/mast-composition.vo";

const repo: jest.Mocked<TowerHeightSpecRepository> = {
  save: jest.fn(),
  findByKey: jest.fn(),
  findByWork: jest.fn(),
};

const makeSpec = () =>
  new TowerHeightSpec({
    workId: "work-1",
    towerType: "N51CR",
    totalHeight: 37.5,
    composition: new MastCompositionVO({ modules: { "TRONCO SUPERIOR": 1 } }),
  });

describe("FindTowerHeightSpecUseCase", () => {
  const useCase = new FindTowerHeightSpecUseCase(repo);

  beforeEach(() => jest.clearAllMocks());

  it("consulta a formação de alturas pela chave (workId, towerType, totalHeight)", async () => {
    const spec = makeSpec();
    repo.findByKey.mockResolvedValue(spec);

    const result = await useCase.execute({
      workId: "work-1",
      towerType: "N51CR",
      totalHeight: 37.5,
    });

    expect(repo.findByKey).toHaveBeenCalledWith({
      workId: "work-1",
      towerType: "N51CR",
      totalHeight: 37.5,
    });
    expect(result).toBe(spec);
  });

  it("sinaliza ausência (null) quando a altura não existe no catálogo", async () => {
    repo.findByKey.mockResolvedValue(null);

    const result = await useCase.execute({
      workId: "work-1",
      towerType: "N51CR",
      totalHeight: 99,
    });

    expect(result).toBeNull();
  });
});
