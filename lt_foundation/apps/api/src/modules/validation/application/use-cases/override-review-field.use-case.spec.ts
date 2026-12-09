import { BadRequestException, NotFoundException } from "@nestjs/common";
import { OverrideReviewFieldUseCase } from "./override-review-field.use-case";
import { InspectReviewFieldUseCase } from "./inspect-review-field.use-case";
import { ReviewItemRepositoryPort } from "../ports/review-item.repository.port";

const repo = {
  getStatus: jest.fn(),
  overrideField: jest.fn(),
  inspectField: jest.fn(),
  reject: jest.fn(),
} as unknown as jest.Mocked<ReviewItemRepositoryPort>;

describe("OverrideReviewFieldUseCase / InspectReviewFieldUseCase (RN-306 / V-302)", () => {
  const override = new OverrideReviewFieldUseCase(repo);
  const inspect = new InspectReviewFieldUseCase(repo);

  beforeEach(() => jest.clearAllMocks());

  it("sobrescreve campo de item PENDING normalmente", async () => {
    repo.getStatus.mockResolvedValue("PENDING");
    await override.execute({
      reviewItemId: "ri-1",
      key: "topHeight",
      humanValue: 1.2,
      userId: "u-1",
    });
    expect(repo.overrideField).toHaveBeenCalledWith({
      reviewItemId: "ri-1",
      key: "topHeight",
      humanValue: 1.2,
      justification: undefined,
      userId: "u-1",
    });
  });

  it("inspeciona campo de item IN_REVIEW normalmente", async () => {
    repo.getStatus.mockResolvedValue("IN_REVIEW");
    await inspect.execute({
      reviewItemId: "ri-1",
      key: "topHeight",
      userId: "u-1",
    });
    expect(repo.inspectField).toHaveBeenCalledWith({
      reviewItemId: "ri-1",
      key: "topHeight",
      userId: "u-1",
    });
  });

  it("recusa override em item APPROVED com V-302 e não altera o campo", async () => {
    repo.getStatus.mockResolvedValue("APPROVED");
    await expect(
      override.execute({
        reviewItemId: "ri-1",
        key: "topHeight",
        humanValue: 1.2,
        userId: "u-1",
      }),
    ).rejects.toThrow(BadRequestException);
    expect(repo.overrideField).not.toHaveBeenCalled();
  });

  it("recusa inspeção em item REJECTED com V-302 e não altera o campo", async () => {
    repo.getStatus.mockResolvedValue("REJECTED");
    await expect(
      inspect.execute({
        reviewItemId: "ri-1",
        key: "topHeight",
        userId: "u-1",
      }),
    ).rejects.toThrow(BadRequestException);
    expect(repo.inspectField).not.toHaveBeenCalled();
  });

  it("recusa override em item inexistente com NotFound", async () => {
    repo.getStatus.mockResolvedValue(null);
    await expect(
      override.execute({
        reviewItemId: "nope",
        key: "topHeight",
        humanValue: 1.2,
        userId: "u-1",
      }),
    ).rejects.toThrow(NotFoundException);
    expect(repo.overrideField).not.toHaveBeenCalled();
  });
});
