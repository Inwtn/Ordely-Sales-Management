import type { OrderResultDto } from '@ordely/contracts';

export interface Figure {
  /** `null` é custo incompleto. */
  minor: string | null;
  /** A tela sempre diz qual dos dois está mostrando (PRODUCT §6.10). */
  kind: 'realizado' | 'estimado';
}

/** O realizado quando já existe; antes disso, o estimado. */
export function bestFigure(realized: string | null, estimated: string | null): Figure {
  return realized !== null
    ? { minor: realized, kind: 'realizado' }
    : { minor: estimated, kind: 'estimado' };
}

export const costFigure = (result: OrderResultDto) =>
  bestFigure(result.realizedCostMinor, result.estimatedCostMinor);

export const profitFigure = (result: OrderResultDto) =>
  bestFigure(result.realizedProfitMinor, result.estimatedProfitMinor);
