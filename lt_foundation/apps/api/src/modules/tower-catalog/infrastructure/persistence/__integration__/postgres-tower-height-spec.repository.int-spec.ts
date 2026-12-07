import { PrismaService } from "../../../../../shared/prisma.service";
import { TowerHeightSpec } from "../../../domain/entities/tower-height-spec.entity";
import { MastCompositionVO } from "../../../domain/value-objects/mast-composition.vo";
import { TheoreticalStayLocationVO } from "../../../domain/value-objects/theoretical-stay-location.vo";
import { PostgresTowerHeightSpecRepositoryAdapter } from "../postgres-tower-height-spec.repository";
import {
  PostgresTestContext,
  seedWork,
  startPostgres,
} from "./postgres-testcontainer";

describe("PostgresTowerHeightSpecRepositoryAdapter (integração)", () => {
  let ctx: PostgresTestContext;
  let repo: PostgresTowerHeightSpecRepositoryAdapter;
  let workId: string;

  const makeSpec = (
    overrides: Partial<ConstructorParameters<typeof TowerHeightSpec>[0]> = {},
  ) =>
    new TowerHeightSpec({
      workId,
      towerType: "N51CR",
      totalHeight: 37.5,
      composition: new MastCompositionVO({
        modules: { "TRONCO SUPERIOR": 1, "EXTENSAO 4,5m": 2 },
      }),
      stayLocation: new TheoreticalStayLocationVO({
        a: 12000,
        b: 9000,
        c: 6000,
        d: 3000,
        h: 39000,
        stayLength: 41000,
      }),
      ...overrides,
    });

  beforeAll(async () => {
    ctx = await startPostgres();
    repo = new PostgresTowerHeightSpecRepositoryAdapter(
      ctx.prisma as unknown as PrismaService,
    );
    workId = await seedWork(ctx.prisma, "height");
  });

  afterAll(async () => {
    await ctx?.stop();
  });

  it("escreve e lê um TowerHeightSpec preservando altura, composição e seed teórico", async () => {
    await repo.save(makeSpec());

    const found = await repo.findByKey({
      workId,
      towerType: "N51CR",
      totalHeight: 37.5,
    });

    expect(found).not.toBeNull();
    expect(found!.totalHeight).toBe(37.5);
    expect(found!.composition.quantityOf("TRONCO SUPERIOR")).toBe(1);
    expect(found!.composition.quantityOf("EXTENSAO 4,5m")).toBe(2);
    expect(found!.hasStayLocation()).toBe(true);
    // Seed sempre THEORETICAL (RN-208/209), nunca consumível como locação final.
    expect(found!.theoreticalStayLocation().status).toBe("THEORETICAL");
    expect(found!.theoreticalStayLocation().a).toBe(12000);
    expect(found!.isUsableAsFinalLocation()).toBe(false);
  });

  it("preserva autoportante sem seed de estai (ausência ≠ zero)", async () => {
    await repo.save(makeSpec({ totalHeight: 30, stayLocation: undefined }));

    const found = await repo.findByKey({
      workId,
      towerType: "N51CR",
      totalHeight: 30,
    });

    expect(found!.hasStayLocation()).toBe(false);
  });

  it("é idempotente na chave de negócio: re-registrar atualiza, não duplica (unicidade)", async () => {
    await repo.save(makeSpec({ totalHeight: 42 }));
    await repo.save(
      makeSpec({
        totalHeight: 42,
        composition: new MastCompositionVO({
          modules: { "TRONCO SUPERIOR": 3 },
        }),
      }),
    );

    const all = await repo.findByWork(workId);
    const h42 = all.filter((s) => s.totalHeight === 42);
    expect(h42).toHaveLength(1);
    expect(h42[0].composition.quantityOf("TRONCO SUPERIOR")).toBe(3);
  });

  it("escopa por obra (RN-510): mesma altura em outra obra coexiste", async () => {
    const otherWorkId = await seedWork(ctx.prisma, "height-outra");
    await repo.save(makeSpec({ workId: otherWorkId }));

    const inOther = await repo.findByKey({
      workId: otherWorkId,
      towerType: "N51CR",
      totalHeight: 37.5,
    });
    expect(inOther).not.toBeNull();
    expect(inOther!.workId).toBe(otherWorkId);
  });
});
