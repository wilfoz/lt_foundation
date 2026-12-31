import { BadRequestException, NotFoundException } from "@nestjs/common";
import { ApplyTheoreticalStayLocationUseCase } from "./apply-theoretical-stay-location.use-case";
import { TowerRepository } from "../ports/tower.repository";
import { Tower } from "../../domain/entities/tower.entity";
import { Angle } from "../../domain/value-objects/angle.vo";
import { FindTowerHeightSpecUseCase } from "../../../tower-catalog/application/use-cases/find-tower-height-spec.use-case";
import { TowerHeightSpec } from "../../../tower-catalog/domain/entities/tower-height-spec.entity";
import { MastCompositionVO } from "../../../tower-catalog/domain/value-objects/mast-composition.vo";
import { TheoreticalStayLocationVO } from "../../../tower-catalog/domain/value-objects/theoretical-stay-location.vo";

const towerRepo: jest.Mocked<TowerRepository> = {
  findById: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  findAll: jest.fn(),
};

const findHeight = {
  execute: jest.fn(),
} as unknown as jest.Mocked<FindTowerHeightSpecUseCase>;

const makeGuyedTower = () =>
  new Tower({
    id: "t1",
    type: "N51CR",
    extension: 0,
    Hu: 37.5,
    classification: "GUYED",
    deflectionAngle: new Angle(0, 0, 0),
  });

const makeHeightSpec = (withStay = true) =>
  new TowerHeightSpec({
    workId: "work-1",
    towerType: "N51CR",
    totalHeight: 37.5,
    composition: new MastCompositionVO({ modules: { "TRONCO SUPERIOR": 1 } }),
    stayLocation: withStay
      ? new TheoreticalStayLocationVO({
          a: 12,
          b: 9,
          c: 6,
          d: 3,
          h: 39,
          stayLength: 41,
        })
      : undefined,
  });

describe("ApplyTheoreticalStayLocationUseCase", () => {
  const useCase = new ApplyTheoreticalStayLocationUseCase(
    towerRepo,
    findHeight,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    towerRepo.update.mockImplementation(async (t) => t);
  });

  it("aplica A/B/C/D do TowerHeightSpec como seed teórico dos estais (RN-208)", async () => {
    const tower = makeGuyedTower();
    towerRepo.findById.mockResolvedValue(tower);
    findHeight.execute.mockResolvedValue(makeHeightSpec());

    await useCase.execute({ workId: "work-1", towerId: "t1" });

    expect(findHeight.execute).toHaveBeenCalledWith({
      workId: "work-1",
      towerType: "N51CR",
      totalHeight: 37.5,
    });
    expect(tower.getElement("A")!.theoreticalData!.distance).toBe(12);
    expect(tower.getElement("D")!.theoreticalData!.distance).toBe(3);
    expect(towerRepo.update).toHaveBeenCalledTimes(1);
  });

  it("marca o seed como THEORETICAL — não é locação final (RN-209/RN-212)", async () => {
    const tower = makeGuyedTower();
    towerRepo.findById.mockResolvedValue(tower);
    findHeight.execute.mockResolvedValue(makeHeightSpec());

    await useCase.execute({ workId: "work-1", towerId: "t1" });

    expect(tower.getElement("A")!.dataSource).toBe("THEORETICAL");
    expect(tower.getElement("B")!.dataSource).not.toBe("RECALCULATED");
  });

  it("ausência de TowerHeightSpec bloqueia o cálculo e não persiste (ausência ≠ zero — RN-006)", async () => {
    towerRepo.findById.mockResolvedValue(makeGuyedTower());
    findHeight.execute.mockResolvedValue(null);

    await expect(
      useCase.execute({ workId: "work-1", towerId: "t1" }),
    ).rejects.toThrow(BadRequestException);
    expect(towerRepo.update).not.toHaveBeenCalled();
  });

  it("rejeita torre autoportante (seed de estai não se aplica)", async () => {
    towerRepo.findById.mockResolvedValue(
      new Tower({
        id: "t2",
        type: "N5SSL",
        extension: 0,
        Hu: 21,
        classification: "SELF_SUPPORTING",
        deflectionAngle: new Angle(0, 0, 0),
      }),
    );

    await expect(
      useCase.execute({ workId: "work-1", towerId: "t2" }),
    ).rejects.toThrow(BadRequestException);
    expect(findHeight.execute).not.toHaveBeenCalled();
  });

  it("lança NotFound quando a torre não existe", async () => {
    towerRepo.findById.mockResolvedValue(null);
    await expect(
      useCase.execute({ workId: "work-1", towerId: "x" }),
    ).rejects.toThrow(NotFoundException);
  });
});
