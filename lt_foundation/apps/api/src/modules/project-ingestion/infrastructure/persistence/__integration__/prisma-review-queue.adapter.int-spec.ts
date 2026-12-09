import { PrismaService } from "../../../../../shared/prisma.service";
import { PrismaReviewQueueAdapter } from "../prisma-review-queue.adapter";
import {
  PostgresTestContext,
  seedWork,
  startPostgres,
} from "../../../../tower-catalog/infrastructure/persistence/__integration__/postgres-testcontainer";

// Task 5.1 — integração do adapter de ReviewQueuePort contra Postgres 16 real:
// enfileirar ParsedRecord(TOWER_STUB)/(TOWER_HEIGHT) cria ReviewItem + ReviewField
// consultáveis na fila da obra, com `data` íntegro (round-trip JSONB).
describe("PrismaReviewQueueAdapter (integração)", () => {
  let ctx: PostgresTestContext;
  let adapter: PrismaReviewQueueAdapter;
  let workId: string;

  beforeAll(async () => {
    ctx = await startPostgres();
    adapter = new PrismaReviewQueueAdapter(
      ctx.prisma as unknown as PrismaService,
    );
    workId = await seedWork(ctx.prisma, "ingest");
  });

  afterAll(async () => {
    await ctx?.stop();
  });

  it("enfileira um TOWER_STUB com data e campos (needsReview por confiança)", async () => {
    const data = {
      towerType: "N51SL",
      variants: [
        {
          extension: "0",
          leg: "A",
          geometry: {
            top: { x: 4.69, y: 3.143 },
            base: { x: 4.779, y: 3.202 },
            segments: { A: 5.584 },
          },
          compatibility: { minSection: 0.3, maxSection: 0.6 },
        },
      ],
    };

    const id = await adapter.enqueue({
      workId,
      entityType: "TOWER_STUB",
      data,
      fields: [
        {
          key: "variants[0].geometry.top.x",
          confidence: 0.95,
          needsReview: false,
        },
        {
          key: "variants[0].geometry.top.y",
          confidence: 0.4,
          needsReview: true,
        },
      ],
    });

    const item = await ctx.prisma.reviewItem.findUnique({
      where: { id },
      include: { fields: true },
    });

    expect(item).not.toBeNull();
    expect(item!.entityType).toBe("TOWER_STUB");
    expect(item!.status).toBe("PENDING");
    expect(item!.workId).toBe(workId);
    // Round-trip JSONB íntegro.
    expect((item!.data as any).variants[0].geometry.segments.A).toBeCloseTo(
      5.584,
      3,
    );
    expect(item!.fields).toHaveLength(2);
    const topY = item!.fields.find((f) => f.key.endsWith("top.y"))!;
    expect(topY.needsReview).toBe(true);
  });

  it("enfileira um TOWER_HEIGHT preservando locationTableRowCount", async () => {
    const id = await adapter.enqueue({
      workId,
      entityType: "TOWER_HEIGHT",
      data: {
        towerType: "N51CR",
        variants: [{ totalHeight: 37.5, composition: { modules: {} } }],
        locationTableRowCount: 0,
      },
      fields: [
        { key: "variants[0].totalHeight", confidence: 0.9, needsReview: false },
      ],
    });

    const item = await ctx.prisma.reviewItem.findUnique({ where: { id } });
    expect(item!.entityType).toBe("TOWER_HEIGHT");
    expect((item!.data as any).locationTableRowCount).toBe(0);
  });

  it("aparece na fila pendente da obra", async () => {
    const pending = await ctx.prisma.reviewItem.findMany({
      where: { workId, status: "PENDING" },
    });
    expect(pending.length).toBeGreaterThanOrEqual(2);
  });
});
