import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsIn,
  IsObject,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { EngineeringDocumentType } from "../../domain/services/document-classifier.service";
import {
  ExtractedStubSheet,
  ExtractedHeightSheet,
} from "../../application/ports/extracted-sheet";

// DTO do endpoint de ingestão de prancha de engenharia. Valida a chave da obra, o
// filename (hint RN-214) e o override opcional. O `sheet` são os campos já extraídos
// (OCR/Roboflow fora de escopo); sua estrutura é validada pelo parser a jusante.
export class IngestEngineeringSheetDto {
  @ApiProperty({ description: "Obra à qual o ReviewItem pertence (RN-510)" })
  @IsString()
  @IsNotEmpty()
  workId!: string;

  @ApiProperty({
    description: "Nome do arquivo (hint de classificação — RN-214)",
  })
  @IsString()
  @IsNotEmpty()
  filename!: string;

  @ApiPropertyOptional({ enum: ["STUB_DRAWING", "HEIGHT_FORMATION"] })
  @IsOptional()
  @IsIn(["STUB_DRAWING", "HEIGHT_FORMATION"])
  documentTypeOverride?: EngineeringDocumentType;

  @ApiProperty({ description: "Campos/tabelas já extraídos da prancha" })
  @IsObject()
  sheet!: ExtractedStubSheet | ExtractedHeightSheet;
}
