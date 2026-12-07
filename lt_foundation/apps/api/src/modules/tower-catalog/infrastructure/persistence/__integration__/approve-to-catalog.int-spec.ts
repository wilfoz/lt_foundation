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
import { ParsedDataAssembler } from "../../../application/services/parsed-data.assembler";
import { ReviewItemApprovedListener } from "../../../presentation/listeners/review-item-approved.listener";
import { PostgresStubSpecRepositoryAdapter } from "../postgres-stub-spec.repository";
import { PostgresTowerHeightSpecRepositoryAdapter } from "../postgres-tower-height-spec.repository";
import {
  PostgresTestContext,
  seedWork,
  startPostgres,
} from "./postgres-testcontainer";

// Integração ponta a ponta do fluxo pós-aprovação (RN-220): aprovar um ReviewItem
// de TOWER_STUB/TOWER_HEIGHT dispara o evento, o listener do tower-catalog monta o
// payload e persiste no catálogo da obra. Prova a ligação validação→tower-catalog.
describe("Aprovação → persistência no tower-catalog (integração)", () => {
  let ctx: PostgresTestContext;
  let app: INestApplication;
  let approve: ApproveReviewItemUseCase;
  let stubRepo: StubSpecRepository;
  let heightRepo: TowerHeightSpecRepository;
  let workId: string;
  let userId: string;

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
    await app.init(); // registra os listeners @OnEvent

    approve = app.get(ApproveReviewItemUseCase);
    stubRepo = app.get(StubSpecRepository);
    heightRepo = app.get(TowerHeightSpecRepository);

    workId = await seedWork(ctx.prisma, "approve");
    const user = await ctx.prisma.user.findFirstOrThrow();
    userId = user.id;
  });

  afterAll(async () => {
    await app?.close();
    await ctx?.stop();
  });

  it("ao aprovar um TOWER_STUB, persiste o StubSpec no catálogo da obra", async () => {
    const item = await ctx.prisma.reviewItem.create({
      data: {
        workId,
        entityType: "TOWER_STUB",
        data: {
          towerType: "N5SSL",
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
        },
      },
    });

    await approve.execute(item.id, userId);

    const persisted = await stubRepo.findByKey({
      workId,
      towerType: "N5SSL",
      extension: "0",
      leg: "A",
    });
    expect(persisted).not.toBeNull();
    expect(persisted!.geometry.segments.A).toBeCloseTo(5.584, 3);
    expect(persisted!.compatibility).toEqual({
      minSection: 0.3,
      maxSection: 0.6,
    });
  });

  it("ao aprovar um TOWER_HEIGHT com tabela de locação vazia (V-214), persiste a altura sem seed", async () => {
    const item = await ctx.prisma.reviewItem.create({
      data: {
        workId,
        entityType: "TOWER_HEIGHT",
        data: {
          towerType: "N51CR",
          locationTableRowCount: 0,
          variants: [
            {
              totalHeight: 37.5,
              composition: { modules: { "TRONCO SUPERIOR": 1 } },
              stayLocation: { a: 12, b: 9, c: 6, d: 3, h: 39, stayLength: 41 },
            },
          ],
        },
      },
    });

    await approve.execute(item.id, userId);

    const persisted = await heightRepo.findByKey({
      workId,
      towerType: "N51CR",
      totalHeight: 37.5,
    });
    expect(persisted).not.toBeNull();
    // V-214: sem linhas de locação, o seed teórico não é registrado (ausência ≠ zero).
    expect(persisted!.hasStayLocation()).toBe(false);
    expect(persisted!.composition.quantityOf("TRONCO SUPERIOR")).toBe(1);
  });

  it("não persiste no catálogo para entityType fora do tower-catalog", async () => {
    const item = await ctx.prisma.reviewItem.create({
      data: { workId, entityType: "FOUNDATION", data: { irrelevant: true } },
    });

    await approve.execute(item.id, userId);

    const all = await stubRepo.findByWork(workId);
    // Permanece apenas o stub do primeiro teste; o evento FOUNDATION foi ignorado.
    expect(all).toHaveLength(1);
  });
});
