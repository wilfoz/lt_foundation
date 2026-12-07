import { LocationStatus } from "./location-status";

// Locação teórica dos estais por altura de torre (Tab. Alt. Torres, ES-A1):
// distâncias A/B/C/D, altura H e comprimento teórico de 1 estai (L). Valores na
// unidade da prancha (mm na ES-A1); a conversão de unidade é responsabilidade do
// mapper de persistência/fronteira. É sempre um seed THEORETICAL (terreno plano)
// — nunca a locação final (RN-208/RN-209).
export class TheoreticalStayLocationVO {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly h: number;
  readonly stayLength: number;
  readonly status: LocationStatus = "THEORETICAL";

  constructor(params: {
    a: number;
    b: number;
    c: number;
    d: number;
    h: number;
    stayLength: number;
  }) {
    const values = Object.entries(params);
    for (const [name, value] of values) {
      if (!(value > 0)) {
        throw new Error(
          `TheoreticalStayLocationVO: ${name} deve ser > 0 (distância teórica positiva)`,
        );
      }
    }
    this.a = params.a;
    this.b = params.b;
    this.c = params.c;
    this.d = params.d;
    this.h = params.h;
    this.stayLength = params.stayLength;
  }
}
