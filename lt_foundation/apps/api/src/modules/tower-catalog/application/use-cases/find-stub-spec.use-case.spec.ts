import { FindStubSpecUseCase } from "./find-stub-spec.use-case";
import { StubSpecRepository } from "../ports/stub-spec.repository";
import { StubSpec } from "../../domain/entities/stub-spec.entity";
import { StubGeometryVO } from "../../domain/value-objects/stub-geometry.vo";

const repo: jest.Mocked<StubSpecRepository> = {
  save: jest.fn(),
  findByKey: jest.fn(),
  findByWork: jest.fn(),
};

const makeSpec = () =>
  new StubSpec({
    workId: "work-1",
    towerType: "N5SSL",
    extension: "0",
    leg: "A",
    geometry: new StubGeometryVO({
      top: { x: 4.69, y: 3.143 },
      base: { x: 4.779, y: 3.202 },
    }),
  });

describe("FindStubSpecUseCase", () => {
  const useCase = new FindStubSpecUseCase(repo);

  beforeEach(() => jest.clearAllMocks());

  it("consulta o StubSpec pela chave (workId, towerType, extension, leg)", async () => {
    const spec = makeSpec();
    repo.findByKey.mockResolvedValue(spec);

    const result = await useCase.execute({
      workId: "work-1",
      towerType: "N5SSL",
      extension: "0",
      leg: "A",
    });

    expect(repo.findByKey).toHaveBeenCalledWith({
      workId: "work-1",
      towerType: "N5SSL",
      extension: "0",
      leg: "A",
    });
    expect(result).toBe(spec);
  });

  it("sinaliza ausência (null) quando a combinação não existe (não retorna zero)", async () => {
    repo.findByKey.mockResolvedValue(null);

    const result = await useCase.execute({
      workId: "work-1",
      towerType: "N5SSL",
      extension: "9",
      leg: "Z",
    });

    expect(result).toBeNull();
  });
});
