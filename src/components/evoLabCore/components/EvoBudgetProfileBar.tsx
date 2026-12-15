// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — BUDGET PROFILE & COMPONENT OWNERSHIP BAR
// Principle: "PRECIO AUSENTE ES UNKNOWN, NUNCA $0. SEPARAR OWNED DE COMPRA."
// ============================================================================

import React from 'react';
import { AlertTriangle, DollarSign } from 'lucide-react';
import type { BudgetProfile } from '../types';
import type { BuildCostSubtotal, BuildCostSummary } from '../services/buildCostSummary';

interface EvoBudgetProfileBarProps {
  budget: BudgetProfile;
  onChangeBudget: (updated: BudgetProfile) => void;
  costs: BuildCostSummary;
}

export const EvoBudgetProfileBar: React.FC<EvoBudgetProfileBarProps> = ({
  budget,
  onChangeBudget,
  costs,
}) => {
  // Factores didácticos fijos, no cotización de mercado.
  const currencyMultiplier =
    budget.currency === 'ARS' ? 1200 : budget.currency === 'EUR' ? 0.92 : budget.currency === 'BRL' ? 5.6 : 1;
  const currencySymbol =
    budget.currency === 'EUR' ? '€' : budget.currency === 'ARS' ? '$' : budget.currency === 'BRL' ? 'R$' : '$';
  const maxBudget = typeof budget.maxBudget === 'number' && Number.isFinite(budget.maxBudget) && budget.maxBudget > 0
    ? budget.maxBudget
    : null;
  const effective = budget.alreadyOwnedValueExcluded ? costs.toBuy : costs.total;
  const effectiveCost = effective.valueUsd;
  const remainingBudget = effectiveCost !== null && maxBudget !== null ? maxBudget - effectiveCost : null;
  const pctUsed = effectiveCost !== null && maxBudget !== null
    ? Math.max(0, Math.round((effectiveCost / maxBudget) * 100))
    : null;
  const exceeded = remainingBudget !== null && remainingBudget < 0;
  const formatMoney = (valueUsd: number) => `${currencySymbol}${Math.round(valueUsd * currencyMultiplier).toLocaleString()}`;

  const renderCost = (label: string, item: BuildCostSubtotal, tone: string) => (
    <div className="p-2.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80">
      <span className="text-[9px] text-zinc-500 uppercase block font-mono">{label}</span>
      <span className={`font-mono font-bold text-sm ${item.valueUsd === null ? 'text-amber-300' : tone}`}>
        {item.valueUsd === null ? 'UNKNOWN' : formatMoney(item.valueUsd)}
      </span>
      {item.valueUsd === null && item.itemCount > 0 && (
        <span className="mt-1 block text-[9px] text-zinc-500">Subtotal conocido: {formatMoney(item.knownSubtotalUsd)}</span>
      )}
    </div>
  );

  return (
    <div className="p-4 rounded-2xl bg-[#0d1017] border border-zinc-800 space-y-3 font-mono-tech select-none shadow-xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <span className="font-display font-black text-xs text-white uppercase tracking-wider">
              PERFIL DE PRESUPUESTO & PROPIEDAD
            </span>
          </div>

          <div role="group" aria-label="Moneda de presupuesto" className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 text-[10px]">
            {(['USD', 'EUR', 'ARS', 'BRL'] as const).map(curr => (
              <button
                key={curr}
                type="button"
                aria-pressed={budget.currency === curr}
                onClick={() => onChangeBudget({ ...budget, currency: curr })}
                className={`px-2 py-0.5 rounded-lg font-bold transition-all cursor-pointer ${
                  budget.currency === curr
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {curr}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 text-xs">
            <label htmlFor="evo-build-max-budget" className="text-zinc-400 text-[11px]">Límite:</label>
            <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl px-2 py-1">
              <span className="text-zinc-500 text-[10px] mr-1">{currencySymbol}</span>
              <input
                id="evo-build-max-budget"
                type="number"
                min="1"
                step="1"
                value={budget.maxBudget ?? ''}
                placeholder="1500"
                onChange={event => onChangeBudget({
                  ...budget,
                  maxBudget: event.target.value ? Number.parseInt(event.target.value, 10) : undefined,
                })}
                className="w-16 bg-transparent text-white font-mono text-xs focus:outline-none"
              />
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={budget.alreadyOwnedValueExcluded}
            onChange={event => onChangeBudget({ ...budget, alreadyOwnedValueExcluded: event.target.checked })}
            className="rounded bg-zinc-900 border-zinc-700 text-emerald-500 focus:ring-0"
          />
          <span className="text-[11px]">
            Excluir del gasto piezas que <strong className="text-emerald-400 font-mono">YA TENGO (OWNED)</strong>
          </span>
        </label>
      </div>

      {budget.currency !== 'USD' && (
        <p className="text-[10px] text-zinc-500">Conversión didáctica con factor fijo; no es cotización de mercado ni tiene frescura en vivo.</p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
        {renderCost('VALOR TOTAL EQUIPO', costs.total, 'text-zinc-200')}
        {renderCost('AHORRO // YA POSEÍDO', costs.owned, 'text-emerald-400')}
        {renderCost('A COMPRAR REAL', costs.toBuy, 'text-purple-300')}
        <div className="p-2.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80">
          <span className="text-[9px] text-zinc-500 uppercase block font-mono">PRESUPUESTO RESTANTE</span>
          <span className={`font-mono font-bold text-sm ${remainingBudget === null ? 'text-amber-300' : exceeded ? 'text-red-400' : 'text-emerald-400'}`}>
            {remainingBudget === null ? 'UNKNOWN' : formatMoney(remainingBudget)}
          </span>
        </div>
      </div>

      {costs.total.unknownPriceCount > 0 && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-950/20 p-2.5 text-[10px] text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{costs.total.unknownPriceCount} precio(s) UNKNOWN. No se contabilizan como $0 ni permiten afirmar un total o saldo no demostrado.</span>
        </div>
      )}

      <div className="space-y-1">
        <div className="flex justify-between gap-3 text-[10px] text-zinc-500 font-mono">
          <span>Uso de Presupuesto ({pctUsed === null ? 'UNKNOWN' : `${pctUsed}%`})</span>
          <span>
            {pctUsed === null
              ? maxBudget === null ? 'Definí un límite mayor que cero' : 'Saldo indeterminado por datos incompletos'
              : exceeded ? '¡PRESUPUESTO EXCEDIDO!' : `${formatMoney(remainingBudget ?? 0)} de saldo`}
          </span>
        </div>
        {pctUsed === null ? (
          <div className="h-1.5 rounded-full bg-amber-900/40" aria-label="Uso de presupuesto indeterminado" />
        ) : (
          <div
            role="progressbar"
            aria-label="Uso de presupuesto"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, pctUsed)}
            aria-valuetext={`${pctUsed}%${exceeded ? ', presupuesto excedido' : ''}`}
            className="w-full h-1.5 rounded-full bg-zinc-900 overflow-hidden"
          >
            <div
              className={`h-full transition-all duration-300 rounded-full ${pctUsed > 100 ? 'bg-red-500' : pctUsed > 85 ? 'bg-amber-400' : 'bg-gradient-to-r from-emerald-500 to-cyan-400'}`}
              style={{ width: `${Math.min(100, pctUsed)}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
