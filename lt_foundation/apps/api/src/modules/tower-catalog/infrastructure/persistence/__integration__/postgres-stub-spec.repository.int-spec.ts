import { PrismaService } from "../../../../../shared/prisma.service";
import { StubSpec } from "../../../domain/entities/stub-spec.entity";
import { StubGeometryVO } from "../../../domain/value-objects/stub-geometry.vo";
import { PostgresStubSpecRepositoryAdapter } from "../postgres-stub-spec.repository";
import {
  PostgresTestContext,
  seedWork,
  startPostgres,
} from "./postgres-testcontainer";

describe("PostgresStubSpecRepositoryAdapter (integração)", () => {
  let ctx: PostgresTestContext;
  let repo: PostgresStubSpecRepositoryAdapter;
  let workId: string;

  const makeSpec = (
    overrides: Partial<ConstructorParameters<typeof StubSpec>[0]> = {},
  ) =>
    new StubSpec({
      workId,
      towerType: "N5SSL",
      extension: "0",
      leg: "A",
      geometry: new StubGeometryVO({
        top: { x: 4.69, y: 3.143 },
        base: { x: 4.779, y: 3.202 },
        segments: { A: 5.584, B: 3.418 },
      }),
      compatibility: { minSection: 0.3, maxSection: 0.6 },
      ...overrides,
    });

  beforeAll(async () => {
    ctx = await startPostgres();
    repo = new PostgresStubSpecRepositoryAdapter(
      ctx.prisma as unknown as PrismaService,
    );
    workId = await seedWork(ctx.prisma, "stub");
  });

  afterAll(async () => {
    await ctx?.stop();
  });

  it("escreve e lê um StubSpec preservando geometria e faixa de compatibilidade", async () => {
    await repo.save(makeSpec());

    const found = await repo.findByKey({
      workId,
      towerType: "N5SSL",
      extension: "0",
      leg: "A",
    });

    expect(found).not.toBeNull();
    expect(found!.geometry.top.x).toBeCloseTo(4.69, 3);
    expect(found!.geometry.segments.A).toBeCloseTo(5.584, 3);
    // Ausência ≠ zero: segmento não declarado volta como undefined, nunca 0.
    expect(found!.geometry.segments.C).toBeUndefined();
    expect(found!.compatibility).toEqual({ minSection: 0.3, maxSection: 0.6 });
  });

  it("preserva a ausência da faixa de compatibilidade (JSON null → undefined)", async () => {
    await repo.save(makeSpec({ leg: "B", compatibility: undefined }));

    const found = await repo.findByKey({
      workId,
      towerType: "N5SSL",
      extension: "0",
      leg: "B",
    });

    expect(found!.hasCompatibilityRange()).toBe(false);
  });

  it("é idempotente na chave de negócio: re-registrar atualiza, não duplica (unicidade)", async () => {
    await repo.save(makeSpec({ leg: "C" }));
    await repo.save(
      makeSpec({
        leg: "C",
        compatibility: { minSection: 0.4, maxSection: 0.7 },
      }),
    );

    const all = await repo.findByWork(workId);
    const legC = all.filter((s) => s.leg === "C");
    expect(legC).toHaveLength(1);
    expect(legC[0].compatibility).toEqual({ minSection: 0.4, maxSection: 0.7 });
  });

  it("escopa por obra (RN-510): mesma chave em outra obra coexiste", async () => {
    const otherWorkId = await seedWork(ctx.prisma, "stub-outra");
    await repo.save(makeSpec({ workId: otherWorkId, leg: "A" }));

    const inOther = await repo.findByKey({
      workId: otherWorkId,
      towerType: "N5SSL",
      extension: "0",
      leg: "A",
    });
    expect(inOther).not.toBeNull();
    expect(inOther!.workId).toBe(otherWorkId);
  });

  it("lê todos os stubs de uma obra (findByWork)", async () => {
    const all = await repo.findByWork(workId);
    expect(all.length).toBeGreaterThanOrEqual(3);
    expect(all.every((s) => s.workId === workId)).toBe(true);
  });
});
