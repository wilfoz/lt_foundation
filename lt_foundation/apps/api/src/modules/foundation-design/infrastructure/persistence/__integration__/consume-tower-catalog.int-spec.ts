import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PrismaService } from "../../../../../shared/prisma.service";

// tower-catalog
import { StubSpecRepository } from "../../../../tower-catalog/application/ports/stub-spec.repository";
import { TowerHeightSpecRepository } from "../../../../tower-catalog/application/ports/tower-height-spec.repository";
import { PostgresStubSpecRepositoryAdapter } from "../../../../tower-catalog/infrastructure/persistence/postgres-stub-spec.repository";
import { PostgresTowerHeightSpecRepositoryAdapter } from "../../../../tower-catalog/infrastructure/persistence/postgres-tower-height-spec.repository";
import { FindTowerHeightSpecUseCase } from "../../../../tower-catalog/application/use-cases/find-tower-height-spec.use-case";
import { CheckStubCompatibilityUseCase } from "../../../../tower-catalog/application/use-cases/check-stub-compatibility.use-case";
import { StubSpec } from "../../../../tower-catalog/domain/entities/stub-spec.entity";
import { StubGeometryVO } from "../../../../tower-catalog/domain/value-objects/stub-geometry.vo";
import { TowerHeightSpec } from "../../../../tower-catalog/domain/entities/tower-height-spec.entity";
import { MastCompositionVO } from "../../../../tower-catalog/domain/value-objects/mast-composition.vo";
import { TheoreticalStayLocationVO } from "../../../../tower-catalog/domain/value-objects/theoretical-stay-location.vo";

// foundation-design
import { TowerRepository } from "../../../application/ports/tower.repository";
import { PrismaTowerRepository } from "../prisma-tower.repository";
import { StubCompatibilityChecker } from "../../../application/services/stub-compatibility.checker";
import { StubCompatibilityValidationService } from "../../../application/services/stub-compatibility-validation.service";
import { ApplyTheoreticalStayLocationUseCase } from "../../../application/use-cases/apply-theoretical-stay-location.use-case";
import { Tower } from "../../../domain/entities/tower.entity";
import { Angle } from "../../../domain/value-objects/angle.vo";
import { CaissonFoundation } from "../../../domain/entities/foundation.entity";
import { ValidationService } from "../../../domain/services/validation.service";

import {
  PostgresTestContext,
  seedWork,
  startPostgres,
} from "../../../../tower-catalog/infrastructure/persistence/__integration__/postgres-testcontainer";

// Task 5.1 — integração ponta a ponta do consumo do tower-catalog pelo
// foundation-design: seed teórico aplicado e persistido; seleção com seção fora da
// faixa gera validação bloqueante que barra a emissão (V-016).
describe("foundation-design consome tower-catalog (integração E2E)", () => {
  let ctx: PostgresTestContext;
  let app: INestApplication;
  let towerRepo: TowerRepository;
  let stubRepo: StubSpecRepository;
  let heightRepo: TowerHeightSpecRepository;
  let applySeed: ApplyTheoreticalStayLocationUseCase;
  let stubValidation: StubCompatibilityValidationService;
  let workId: string;

  beforeAll(async () => {
    ctx = await startPostgres();

    const moduleRef = await Test.createTestingModule({
      providers: [
        { provide: PrismaService, useValue: ctx.prisma },
        { provide: TowerRepository, useClass: PrismaTowerRepository },
        {
          provide: StubSpecRepository,
          useClass: PostgresStubSpecRepositoryAdapter,
        },
        {
          provide: TowerHeightSpecRepository,
          useClass: PostgresTowerHeightSpecRepositoryAdapter,
        },
        FindTowerHeightSpecUseCase,
        CheckStubCompatibilityUseCase,
        StubCompatibilityChecker,
        StubCompatibilityValidationService,
        ApplyTheoreticalStayLocationUseCase,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    towerRepo = app.get(TowerRepository);
    stubRepo = app.get(StubSpecRepository);
    heightRepo = app.get(TowerHeightSpecRepository);
    applySeed = app.get(ApplyTheoreticalStayLocationUseCase);
    stubValidation = app.get(StubCompatibilityValidationService);

    workId = await seedWork(ctx.prisma, "fd");
  });

  afterAll(async () => {
    await app?.close();
    await ctx?.stop();
  });

  it("aplica o seed teórico (TowerHeightSpec) na torre estaiada e persiste", async () => {
    await heightRepo.save(
      new TowerHeightSpec({
        workId,
        towerType: "N51CR",
        totalHeight: 37.5,
        composition: new MastCompositionVO({
          modules: { "TRONCO SUPERIOR": 1 },
        }),
        stayLocation: new TheoreticalStayLocationVO({
          a: 12,
          b: 9,
          c: 6,
          d: 3,
          h: 39,
          stayLength: 41,
        }),
      }),
    );

    const tower = new Tower({
      id: "tw-guyed-1",
      type: "N51CR",
      extension: 0,
      Hu: 37.5,
      classification: "GUYED",
      deflectionAngle: new Angle(0, 0, 0),
    });
    await towerRepo.save(tower);

    await applySeed.execute({ workId, towerId: "tw-guyed-1" });

    const reloaded = await towerRepo.findById("tw-guyed-1");
    expect(reloaded!.getElement("A")!.theoreticalData!.distance).toBe(12);
    expect(reloaded!.getElement("D")!.theoreticalData!.distance).toBe(3);
  });

  it("seção de fundação fora da faixa do stub gera validação bloqueante que barra a emissão", async () => {
    await stubRepo.save(
      new StubSpec({
        workId,
        towerType: "N5SSL",
        extension: "0",
        leg: "A",
        geometry: new StubGeometryVO({
          top: { x: 1, y: 1 },
          base: { x: 1, y: 1 },
        }),
        compatibility: { minSection: 0.3, maxSection: 0.6 },
      }),
    );

    const tower = new Tower({
      id: "tw-self-1",
      type: "N5SSL",
      extension: 0,
      Hu: 21,
      classification: "SELF_SUPPORTING",
      deflectionAngle: new Angle(0, 0, 0),
    });
    await towerRepo.save(tower);
    // Fundação com shaftDiameter 0.9 → fora da faixa [0.3, 0.6].
    tower.getLeg("A")!.foundation = new CaissonFoundation(
      {
        shaftDiameter: 0.9,
        baseDiameter: 1.4,
        shaftHeight: 3,
        frustumHeight: 0.4,
        baseHeight: 0.8,
      },
      "c1",
    );
    await towerRepo.update(tower);

    const reloaded = await towerRepo.findById("tw-self-1");
    const validations = await stubValidation.collect(workId, reloaded!);

    expect(validations.some((v) => v.severity === "BLOCKING")).toBe(true);
    expect(() =>
      new ValidationService().assertEmissionAllowed(validations),
    ).toThrow(/EMISSION_BLOCKED/);
  });

  it("seção dentro da faixa não bloqueia a emissão por stub", async () => {
    const tower = new Tower({
      id: "tw-self-2",
      type: "N5SSL",
      extension: 0,
      Hu: 21,
      classification: "SELF_SUPPORTING",
      deflectionAngle: new Angle(0, 0, 0),
    });
    await towerRepo.save(tower);
    tower.getLeg("A")!.foundation = new CaissonFoundation(
      {
        shaftDiameter: 0.5,
        baseDiameter: 1.4,
        shaftHeight: 3,
        frustumHeight: 0.4,
        baseHeight: 0.8,
      },
      "c2",
    );
    await towerRepo.update(tower);

    const reloaded = await towerRepo.findById("tw-self-2");
    const validations = await stubValidation.collect(workId, reloaded!);

    expect(validations).toHaveLength(0);
  });
});
