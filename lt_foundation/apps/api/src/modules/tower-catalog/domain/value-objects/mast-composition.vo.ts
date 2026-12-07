// Composição do mastro/estrutura por altura de torre, conforme a prancha de
// Formação das Alturas (ES-A1): módulos como TRONCO SUPERIOR, TRONCO INFERIOR,
// EXTENSÃO 4,5m, EXTENSÃO. Mapa aberto (nomes de módulo variam por tipo de torre);
// ausência de um módulo é distinta de zero.
export type MastModules = Record<string, number>;

export class MastCompositionVO {
  readonly modules: MastModules;

  constructor(params: { modules?: MastModules }) {
    this.modules = params.modules ?? {};
  }

  quantityOf(moduleName: string): number | undefined {
    return this.modules[moduleName];
  }
}
