import type { BuildComponentItem } from '../types';

export type BuildCostStatus = 'EMPTY' | 'KNOWN' | 'PARTIAL_UNKNOWN' | 'UNKNOWN';

export interface BuildCostSubtotal {
  /** null = no demostrado; jamás convertir precio ausente en cero. */
  valueUsd: number | null;
  knownSubtotalUsd: number;
  itemCount: number;
  knownPriceCount: number;
  unknownPriceCount: number;
  status: BuildCostStatus;
}

export interface BuildCostSummary {
  total: BuildCostSubtotal;
  owned: BuildCostSubtotal;
  toBuy: BuildCostSubtotal;
}

type CostItem = Pick<BuildComponentItem, 'estimatedPriceUsd' | 'ownershipState'>;

export function isKnownBuildPrice(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function subtotal(items: CostItem[], emptyValueUsd: number | null): BuildCostSubtotal {
  if (items.length === 0) {
    return {
      valueUsd: emptyValueUsd,
      knownSubtotalUsd: 0,
      itemCount: 0,
      knownPriceCount: 0,
      unknownPriceCount: 0,
      status: emptyValueUsd === null ? 'EMPTY' : 'KNOWN',
    };
  }
  let knownSubtotalUsd = 0;
  let knownPriceCount = 0;
  for (const item of items) {
    if (isKnownBuildPrice(item.estimatedPriceUsd)) {
      knownSubtotalUsd += item.estimatedPriceUsd;
      knownPriceCount += 1;
    }
  }
  const unknownPriceCount = items.length - knownPriceCount;
  return {
    valueUsd: unknownPriceCount === 0 ? knownSubtotalUsd : null,
    knownSubtotalUsd,
    itemCount: items.length,
    knownPriceCount,
    unknownPriceCount,
    status: unknownPriceCount === 0 ? 'KNOWN' : knownPriceCount > 0 ? 'PARTIAL_UNKNOWN' : 'UNKNOWN',
  };
}

export function summarizeBuildCosts(items: readonly CostItem[]): BuildCostSummary {
  const ownedItems = items.filter(item => item.ownershipState === 'OWNED');
  const toBuyItems = items.filter(item => item.ownershipState !== 'OWNED');
  return {
    total: subtotal([...items], null),
    // Con piezas seleccionadas y ninguna OWNED, el ahorro owned es un cero conocido.
    owned: subtotal(ownedItems, items.length > 0 ? 0 : null),
    // Si todo ya se posee, no hay compra pendiente aunque se desconozca el valor histórico.
    toBuy: subtotal(toBuyItems, items.length > 0 ? 0 : null),
  };
}
