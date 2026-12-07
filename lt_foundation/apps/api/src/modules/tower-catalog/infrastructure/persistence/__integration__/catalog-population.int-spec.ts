import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { PrismaService } from "../../../../../shared/prisma.service";
import { PrismaReviewRepository } from "../../../../validation/infrastructure/prisma-review.repository";
import { ApproveReviewItemUseCase } from "../../../../validation/application/use-cases/approve-review-item.use-case";
import { StubSpecRepository } from "../../../application/ports/stub-spec.repository";
import { TowerHeightSpecRepository } from "../../../application/ports/tower-height-spec.repository";
import { RegisterStubSpecUseCase } from "../../../application/use-cases/register-stub-spec.use-case";
import { RegisterTowerHeightSpecUseCase } from "../../../application/use-cases/register-tower-height-spec.use-case";
import { FindStubSpecUseCase } from "../../../application/use-cases/find-stub-spec.use-case";
import { FindTowerHeightSpecUseCase } from "../../../application/use-cases/find-tower-height-spec.use-case";
import { ParsedDataAssembler } from "../../../application/services/parsed-data.assembler";
import { ReviewItemApprovedListener } from "../../../presentation/listeners/review-item-approved.listener";
import { PostgresStubSpecRepositoryAdapter } from "../postgres-stub-spec.repository";
import { PostgresTowerHeightSpecRepositoryAdapter } from "../postgres-tower-height-spec.repository";
import {
  PostgresTestContext,
  seedWork,
  startPostgres,
} from "./postgres-testcontainer";
import { ES_A0_STUB, ES_A1_HEIGHT } from "./fixtures/es-a0-a1.fixtures";

// Task 6.1 — verificação de integração ponta a ponta: aprovar ES-A0 (STUB_DRAWING)
// e ES-A1 (HEIGHT_FORMATION) a partir de fixtures de ParsedRecord popula o catálogo
// da obra, e a consulta por chave (use cases de leitura) retorna os dados.
describe("Catálogo da obra populado por ES-A0/ES-A1 (integração E2E)", () => {
  let ctx: PostgresTestContext;
  let app: INestApplication;
  let approve: ApproveReviewItemUseCase;
  let findStub: FindStubSpecUseCase;
  let findHeight: FindTowerHeightSpecUseCase;
  let workId: string;
  let userId: string;

  const approveWith = async (entityType: string, data: unknown) => {
    const item = await ctx.prisma.reviewItem.create({
      data: { workId, entityType: entityType as never, data: data as never },
    });
    await approve.execute(item.id, userId);
  };

  beforeAll(async () => {
    ctx = await startPostgres();

    const moduleRef = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot()],
      providers: [
        { provide: PrismaService, useValue: ctx.prisma },
        PrismaReviewRepository,
        ApproveReviewItemUseCase,
        ParsedDataAssembler,
        RegisterStubSpecUseCase,
        RegisterTowerHeightSpecUseCase,
        FindStubSpecUseCase,
        FindTowerHeightSpecUseCase,
        ReviewItemApprovedListener,
        {
          provide: StubSpecRepository,
          useClass: PostgresStubSpecRepositoryAdapter,
        },
        {
          provide: TowerHeightSpecRepository,
          useClass: PostgresTowerHeightSpecRepositoryAdapter,
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    approve = app.get(ApproveReviewItemUseCase);
    findStub = app.get(FindStubSpecUseCase);
    findHeight = app.get(FindTowerHeightSpecUseCase);

    workId = await seedWork(ctx.prisma, "e2e");
    userId = (await ctx.prisma.user.findFirstOrThrow()).id;

    await approveWith("TOWER_STUB", ES_A0_STUB);
    await approveWith("TOWER_HEIGHT", ES_A1_HEIGHT);
  });

  afterAll(async () => {
    await app?.close();
    await ctx?.stop();
  });

  it("ES-A0: cada variante de stub é consultável por chave", async () => {
    const legA = await findStub.execute({
      workId,
      towerType: "N51SL",
      extension: "0",
      leg: "A",
    });
    const legB = await findStub.execute({
      workId,
      towerType: "N51SL",
      extension: "0",
      leg: "B",
    });

    expect(legA!.geometry.segments.B).toBeCloseTo(3.418, 3);
    expect(legB!.geometry.segments.B).toBeUndefined(); // ausência ≠ zero
    expect(legA!.compatibility).toEqual({ minSection: 0.3, maxSection: 0.6 });
  });

  it("ES-A1: cada altura é consultável por chave com seed teórico THEORETICAL", async () => {
    const h375 = await findHeight.execute({
      workId,
      towerType: "N51CR",
      totalHeight: 37.5,
    });
    const h435 = await findHeight.execute({
      workId,
      towerType: "N51CR",
      totalHeight: 43.5,
    });

    expect(h375!.theoreticalStayLocation().status).toBe("THEORETICAL");
    expect(h375!.theoreticalStayLocation().a).toBe(12000);
    expect(h375!.isUsableAsFinalLocation()).toBe(false);
    expect(h435!.composition.quantityOf("EXTENSAO 4,5m")).toBe(3);
  });

  it("combinação inexistente sinaliza ausência (null), não zero", async () => {
    const missing = await findStub.execute({
      workId,
      towerType: "N51SL",
      extension: "9",
      leg: "D",
    });
    expect(missing).toBeNull();
  });
});
