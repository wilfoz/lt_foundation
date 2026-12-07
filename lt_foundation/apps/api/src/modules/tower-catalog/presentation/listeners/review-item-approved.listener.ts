import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import {
  REVIEW_ITEM_APPROVED,
  ReviewItemApprovedEvent,
} from "../../../validation/application/events/review-item-approved.event";
import { RegisterStubSpecUseCase } from "../../application/use-cases/register-stub-spec.use-case";
import { RegisterTowerHeightSpecUseCase } from "../../application/use-cases/register-tower-height-spec.use-case";
import { ParsedDataAssembler } from "../../application/services/parsed-data.assembler";
import {
  HeightFormationParsedData,
  StubDrawingParsedData,
} from "../../application/ports/parsed-data";

// Ponto de integração validação→tower-catalog: ao aprovar um ReviewItem de
// TOWER_STUB/TOWER_HEIGHT, persiste o dado aprovado no catálogo da obra (RN-220).
// Nada é registrado sem este evento (que só dispara após aprovação humana — RN-207).
@Injectable()
export class ReviewItemApprovedListener {
  private readonly logger = new Logger(ReviewItemApprovedListener.name);

  constructor(
    private readonly assembler: ParsedDataAssembler,
    private readonly registerStub: RegisterStubSpecUseCase,
    private readonly registerHeight: RegisterTowerHeightSpecUseCase,
  ) {}

  @OnEvent(REVIEW_ITEM_APPROVED)
  async handle(event: ReviewItemApprovedEvent): Promise<void> {
    if (!event.data) return;

    if (event.entityType === "TOWER_STUB") {
      const payloads = this.assembler.assembleStub(
        event.workId,
        event.data as StubDrawingParsedData,
      );
      for (const payload of payloads) {
        await this.registerStub.execute({
          reviewItemId: event.reviewItemId,
          entityType: "TOWER_STUB",
          status: "APPROVED",
          payload,
        });
      }
      return;
    }

    if (event.entityType === "TOWER_HEIGHT") {
      const { payloads, alerts } = this.assembler.assembleHeight(
        event.workId,
        event.data as HeightFormationParsedData,
      );
      for (const alert of alerts) {
        this.logger.warn(`ReviewItem ${event.reviewItemId}: ${alert}`);
      }
      for (const payload of payloads) {
        await this.registerHeight.execute({
          reviewItemId: event.reviewItemId,
          entityType: "TOWER_HEIGHT",
          status: "APPROVED",
          payload,
        });
      }
    }
  }
}
