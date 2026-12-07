import { Module } from "@nestjs/common";
import { PrismaService } from "../../shared/prisma.service";
import { StubSpecRepository } from "./application/ports/stub-spec.repository";
import { TowerHeightSpecRepository } from "./application/ports/tower-height-spec.repository";
import { PostgresStubSpecRepositoryAdapter } from "./infrastructure/persistence/postgres-stub-spec.repository";
import { PostgresTowerHeightSpecRepositoryAdapter } from "./infrastructure/persistence/postgres-tower-height-spec.repository";
import { RegisterStubSpecUseCase } from "./application/use-cases/register-stub-spec.use-case";
import { RegisterTowerHeightSpecUseCase } from "./application/use-cases/register-tower-height-spec.use-case";
import { FindStubSpecUseCase } from "./application/use-cases/find-stub-spec.use-case";
import { FindTowerHeightSpecUseCase } from "./application/use-cases/find-tower-height-spec.use-case";
import { CheckStubCompatibilityUseCase } from "./application/use-cases/check-stub-compatibility.use-case";
import { ParsedDataAssembler } from "./application/services/parsed-data.assembler";
import { ReviewItemApprovedListener } from "./presentation/listeners/review-item-approved.listener";

// Bounded context tower-catalog: liga os ports outbound aos adapters Postgres,
// expõe os use cases e registra o listener que persiste o dado aprovado (RN-220).
@Module({
  providers: [
    PrismaService,
    {
      provide: StubSpecRepository,
      useClass: PostgresStubSpecRepositoryAdapter,
    },
    {
      provide: TowerHeightSpecRepository,
      useClass: PostgresTowerHeightSpecRepositoryAdapter,
    },
    RegisterStubSpecUseCase,
    RegisterTowerHeightSpecUseCase,
    FindStubSpecUseCase,
    FindTowerHeightSpecUseCase,
    CheckStubCompatibilityUseCase,
    ParsedDataAssembler,
    ReviewItemApprovedListener,
  ],
  exports: [
    RegisterStubSpecUseCase,
    RegisterTowerHeightSpecUseCase,
    FindStubSpecUseCase,
    FindTowerHeightSpecUseCase,
    CheckStubCompatibilityUseCase,
  ],
})
export class TowerModule {}
