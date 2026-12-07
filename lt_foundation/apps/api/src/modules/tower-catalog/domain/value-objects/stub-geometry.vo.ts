import { Point2D } from "@lt/shared-dtos";

export type StubSegmentLabel =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I";

// Segmentos declarados na prancha de stub (ES-A0). A semântica geométrica fina de
// cada letra ainda não foi confirmada com engenharia (ver design.md — Open Questions);
// por isso são armazenados como declarados, e a ausência de um segmento é distinta de zero.
export type StubSegments = Partial<Record<StubSegmentLabel, number>>;

export class StubGeometryVO {
  readonly top: Point2D;
  readonly base: Point2D;
  readonly segments: StubSegments;

  constructor(params: {
    top: Point2D;
    base: Point2D;
    segments?: StubSegments;
  }) {
    this.top = params.top;
    this.base = params.base;
    this.segments = params.segments ?? {};
  }
}
