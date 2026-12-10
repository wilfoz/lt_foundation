import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  UseGuards,
  BadRequestException,
  HttpException,
  NotFoundException,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiBearerAuth } from "@nestjs/swagger";
import { Allow, IsString, IsNotEmpty, IsOptional } from "class-validator";
import { JwtAuthGuard } from "../../auth/presentation/guards/jwt-auth.guard";
import { CurrentUser } from "../../auth/presentation/decorators/current-user.decorator";
import { JwtPayload } from "../../auth/application/ports/token-service.port";
import { PrismaReviewRepository } from "../infrastructure/prisma-review.repository";
import { ApproveReviewItemUseCase } from "../application/use-cases/approve-review-item.use-case";
import { OverrideReviewFieldUseCase } from "../application/use-cases/override-review-field.use-case";
import { InspectReviewFieldUseCase } from "../application/use-cases/inspect-review-field.use-case";
import { RejectReviewItemUseCase } from "../application/use-cases/reject-review-item.use-case";

export class OverrideFieldDto {
  // Valor humano arbitrário (qualquer JSON). @Allow() libera a propriedade no
  // ValidationPipe global (whitelist + forbidNonWhitelisted) sem impor um tipo.
  @Allow() value: unknown;
  @IsOptional() @IsString() justification?: string;
}

export class RejectDto {
  @IsString() @IsNotEmpty() reason!: string;
}

@ApiTags("Validação")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class ValidationController {
  constructor(
    private readonly repo: PrismaReviewRepository,
    private readonly approveReviewItem: ApproveReviewItemUseCase,
    private readonly overrideReviewField: OverrideReviewFieldUseCase,
    private readonly inspectReviewField: InspectReviewFieldUseCase,
    private readonly rejectReviewItem: RejectReviewItemUseCase,
  ) {}

  @Get("api/v1/obras/:workId/validacao")
  @ApiOperation({ summary: "Fila de revisão de uma obra" })
  queue(@Param("workId") workId: string) {
    return this.repo.findQueueByWork(workId);
  }

  @Get("api/v1/obras/:workId/validacao/count")
  @ApiOperation({ summary: "Contador de itens pendentes" })
  async count(@Param("workId") workId: string) {
    return { pending: await this.repo.countPending(workId) };
  }

  @Get("api/v1/review-items/:id")
  @ApiOperation({ summary: "Detalhe de um ReviewItem" })
  async findOne(@Param("id") id: string) {
    const item = await this.repo.findById(id);
    if (!item) throw new NotFoundException("ReviewItem não encontrado.");
    await this.repo.setInReview(id);
    return item;
  }

  @Put("api/v1/review-items/:id/fields/:key/override")
  @ApiOperation({ summary: "Sobrescrever valor de um campo" })
  override(
    @Param("id") id: string,
    @Param("key") key: string,
    @Body() dto: OverrideFieldDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.overrideReviewField.execute({
      reviewItemId: id,
      key,
      humanValue: dto.value,
      justification: dto.justification,
      userId: user.sub,
    });
  }

  @Put("api/v1/review-items/:id/fields/:key/inspect")
  @ApiOperation({
    summary: "Marcar campo como inspecionado (sem alterar valor)",
  })
  inspect(
    @Param("id") id: string,
    @Param("key") key: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.inspectReviewField.execute({
      reviewItemId: id,
      key,
      userId: user.sub,
    });
  }

  @Post("api/v1/review-items/:id/approve")
  @ApiOperation({ summary: "Aprovar ReviewItem (RN-301)" })
  async approve(@Param("id") id: string, @CurrentUser() user: JwtPayload) {
    try {
      return await this.approveReviewItem.execute(id, user.sub);
    } catch (e) {
      // Erros de regra de negócio (ex.: V-301) viram 400; exceções HTTP já
      // mapeadas são repassadas sem serem rebaixadas a 400.
      if (e instanceof HttpException) throw e;
      throw new BadRequestException(
        e instanceof Error ? e.message : "Erro ao aprovar o item.",
      );
    }
  }

  @Post("api/v1/review-items/:id/reject")
  @ApiOperation({ summary: "Rejeitar ReviewItem com motivo obrigatório" })
  async reject(
    @Param("id") id: string,
    @Body() dto: RejectDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.rejectReviewItem.execute({
      reviewItemId: id,
      userId: user.sub,
      reason: dto.reason,
    });
  }
}
