import { PrismaReviewRepository } from "./prisma-review.repository";

describe("PrismaReviewRepository.overrideField (trilha RN-304)", () => {
  function makePrisma(field: Record<string, unknown>) {
    return {
      reviewField: {
        findUniqueOrThrow: jest.fn().mockResolvedValue(field),
        update: jest.fn().mockResolvedValue({}),
      },
      reviewAuditEntry: {
        create: jest.fn().mockResolvedValue({}),
      },
    } as any;
  }

  it("no 1º override grava previousValue = parsedValue da IA (não null)", async () => {
    const prisma = makePrisma({
      id: "f-1",
      parsedValue: 42,
      humanValue: null,
    });
    const repo = new PrismaReviewRepository(prisma);

    await repo.overrideField({
      reviewItemId: "ri-1",
      key: "topHeight",
      humanValue: 50,
      justification: "leitura correta",
      userId: "u-1",
    });

    expect(prisma.reviewAuditEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: "OVERRIDE",
        previousValue: 42,
        newValue: 50,
        justification: "leitura correta",
      }),
    });
  });

  it("em override subsequente grava previousValue = humanValue anterior", async () => {
    const prisma = makePrisma({
      id: "f-1",
      parsedValue: 42,
      humanValue: 50,
    });
    const repo = new PrismaReviewRepository(prisma);

    await repo.overrideField({
      reviewItemId: "ri-1",
      key: "topHeight",
      humanValue: 55,
      userId: "u-1",
    });

    expect(prisma.reviewAuditEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ previousValue: 50, newValue: 55 }),
    });
  });
});

describe("PrismaReviewRepository.approve (guarda RN-301 / V-301)", () => {
  function makePrisma(fields: Array<Record<string, unknown>>) {
    return {
      reviewItem: {
        findUnique: jest.fn().mockResolvedValue({ id: "ri-1", fields }),
        update: jest.fn().mockResolvedValue({ id: "ri-1", status: "APPROVED" }),
      },
    } as any;
  }

  it("recusa aprovar com campo needsReview não inspecionado (V-301) e não persiste", async () => {
    const prisma = makePrisma([
      { key: "topHeight", needsReview: true, inspected: false },
    ]);
    const repo = new PrismaReviewRepository(prisma);

    await expect(repo.approve("ri-1", "u-1")).rejects.toThrow(/V-301/);
    expect(prisma.reviewItem.update).not.toHaveBeenCalled();
  });

  it("aprova quando todos os campos needsReview estão inspecionados", async () => {
    const prisma = makePrisma([
      { key: "topHeight", needsReview: true, inspected: true },
      { key: "base", needsReview: false, inspected: false },
    ]);
    const repo = new PrismaReviewRepository(prisma);

    const result = await repo.approve("ri-1", "u-1");
    expect(prisma.reviewItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "APPROVED" }),
      }),
    );
    expect(result.status).toBe("APPROVED");
  });
});

describe("PrismaReviewRepository.inspectField (D5)", () => {
  it("grava AuditEntry com ação INSPECT (não APPROVE)", async () => {
    const prisma = {
      reviewField: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({ id: "f-1" }),
        update: jest.fn().mockResolvedValue({}),
      },
      reviewAuditEntry: {
        create: jest.fn().mockResolvedValue({}),
      },
    } as any;

    const repo = new PrismaReviewRepository(prisma);
    await repo.inspectField({
      reviewItemId: "ri-1",
      key: "topHeight",
      userId: "u-1",
    });

    expect(prisma.reviewAuditEntry.create).toHaveBeenCalledWith({
      data: { reviewFieldId: "f-1", userId: "u-1", action: "INSPECT" },
    });
  });
});
