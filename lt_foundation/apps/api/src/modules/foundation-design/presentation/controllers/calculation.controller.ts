import {
  Controller,
  Post,
  Get,
  Param,
  Query,
  Res,
  Body,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { Response } from "express";
import { ApiTags, ApiOperation, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString } from "class-validator";
import { RunFoundationCalculationUseCase } from "../../application/use-cases/run-foundation-calculation.use-case";
import { EmitSpreadsheetUseCase } from "../../application/use-cases/emit-spreadsheet.use-case";
import { ValidationService } from "../../domain/services/validation.service";
import { StubCompatibilityValidationService } from "../../application/services/stub-compatibility-validation.service";
import { TowerRepository } from "../../application/ports/tower.repository";

class EmitSpreadsheetInputDto {
  format: "XLSX" | "PDF" = "XLSX";
  draft: boolean = false;
  // Escopo da obra: obrigatório na emissão final para o gate de compatibilidade de stub.
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  workId?: string;
}

@ApiTags("calculation")
@Controller("api/v1/towers/:towerId")
export class CalculationController {
  private readonly validationService = new ValidationService();

  constructor(
    private readonly runCalculation: RunFoundationCalculationUseCase,
    private readonly emitSpreadsheet: EmitSpreadsheetUseCase,
    private readonly towerRepository: TowerRepository,
    private readonly stubValidation: StubCompatibilityValidationService,
  ) {}

  @Post("calculate")
  @ApiOperation({ summary: "EP-009: Run foundation calculation" })
  async calculate(@Param("towerId") towerId: string) {
    return this.runCalculation.execute(towerId);
  }

  @Get("validations")
  @ApiOperation({ summary: "EP-010: Get validations for tower" })
  async getValidations(
    @Param("towerId") towerId: string,
    @Query("workId") workId?: string,
  ) {
    const tower = await this.towerRepository.findById(towerId);
    if (!tower) return { validations: [] };
    const validations = this.validationService.validate(tower);
    // Agrega a compatibilidade de stub (V-106/V-208/V-504) quando a obra é informada.
    const stubValidations = workId
      ? await this.stubValidation.collect(workId, tower)
      : [];
    return { validations: [...validations, ...stubValidations] };
  }

  @Post("spreadsheet")
  @ApiOperation({ summary: "EP-011: Emit spreadsheet" })
  async handleSpreadsheetEmission(
    @Param("towerId") towerId: string,
    @Body() dto: EmitSpreadsheetInputDto,
    @Res() res: Response,
  ) {
    const result = await this.emitSpreadsheet.execute({
      towerId,
      format: dto.format,
      draft: dto.draft,
      workId: dto.workId,
    });
    res.set({
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${result.filename}"`,
    });
    res.send(result.buffer);
  }
}
