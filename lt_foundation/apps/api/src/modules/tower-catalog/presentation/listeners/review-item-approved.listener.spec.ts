import { ReviewItemApprovedListener } from "./review-item-approved.listener";
import { ParsedDataAssembler } from "../../application/services/parsed-data.assembler";
import { RegisterStubSpecUseCase } from "../../application/use-cases/register-stub-spec.use-case";
import { RegisterTowerHeightSpecUseCase } from "../../application/use-cases/register-tower-height-spec.use-case";
import { ReviewItemApprovedEvent } from "../../../validation/application/events/review-item-approved.event";

const registerStub = {
  execute: jest.fn(),
} as unknown as jest.Mocked<RegisterStubSpecUseCase>;
const registerHeight = {
  execute: jest.fn(),
} as unknown as jest.Mocked<RegisterTowerHeightSpecUseCase>;

const makeListener = () =>
  new ReviewItemApprovedListener(
    new ParsedDataAssembler(),
    registerStub,
    registerHeight,
  );

const event = (
  overrides: Partial<ReviewItemApprovedEvent>,
): ReviewItemApprovedEvent => ({
  reviewItemId: "ri-1",
  workId: "work-1",
  entityType: "TOWER_STUB",
  data: null,
  ...overrides,
});

describe("ReviewItemApprovedListener", () => {
  beforeEach(() => jest.clearAllMocks());

  it("registra um StubSpec por variante ao aprovar TOWER_STUB (RN-220)", async () => {
    await makeListener().handle(
      event({
        entityType: "TOWER_STUB",
        data: {
          towerType: "N5SSL",
          variants: [
            {
              extension: "0",
              leg: "A",
              geometry: { top: { x: 1, y: 2 }, base: { x: 1, y: 2 } },
            },
            {
              extension: "0",
              leg: "B",
              geometry: { top: { x: 3, y: 4 }, base: { x: 3, y: 4 } },
            },
          ],
        },
      }),
    );

    expect(registerStub.execute).toHaveBeenCalledTimes(2);
    expect(registerStub.execute).toHaveBeenCalledWith(
      expect.objectContaining({ status: "APPROVED", entityType: "TOWER_STUB" }),
    );
    expect(registerHeight.execute).not.toHaveBeenCalled();
  });

  it("registra TowerHeightSpec ao aprovar TOWER_HEIGHT", async () => {
    await makeListener().handle(
      event({
        entityType: "TOWER_HEIGHT",
        data: {
          towerType: "N51CR",
          variants: [{ totalHeight: 30, composition: { modules: {} } }],
          locationTableRowCount: 3,
        },
      }),
    );

    expect(registerHeight.execute).toHaveBeenCalledTimes(1);
    expect(registerStub.execute).not.toHaveBeenCalled();
  });

  it("ignora entityType que não pertence ao tower-catalog", async () => {
    await makeListener().handle(event({ entityType: "FOUNDATION", data: {} }));

    expect(registerStub.execute).not.toHaveBeenCalled();
    expect(registerHeight.execute).not.toHaveBeenCalled();
  });

  it("ignora evento sem payload (data nula)", async () => {
    await makeListener().handle(
      event({ entityType: "TOWER_STUB", data: null }),
    );

    expect(registerStub.execute).not.toHaveBeenCalled();
  });
});
