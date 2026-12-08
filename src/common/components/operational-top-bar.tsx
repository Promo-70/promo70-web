import { AlertTriangle, Wifi, WifiOff } from 'lucide-react'
import type { ReactNode } from 'react'
import type {
  BcvRateInfo,
  ConnectionStatus,
  CurrencyDisplayMode,
} from '../types/operational'
import {
  formatBcvRate,
  formatShortTime,
  isBcvRateStale,
} from '../utils/currency'

export interface OperationalTopBarProps {
  bcvRate: BcvRateInfo
  currencyMode?: CurrencyDisplayMode
  onCurrencyModeChange?: (mode: CurrencyDisplayMode) => void
  connectionStatus: ConnectionStatus
  lastSyncedAt?: string
  leftSlot?: ReactNode
  rightSlot?: ReactNode
  className?: string
}

const CURRENCY_OPTIONS: ReadonlyArray<{
  value: CurrencyDisplayMode
  label: string
}> = [
  { value: 'DUAL', label: 'Dual USD/VES' },
  { value: 'USD', label: 'USD' },
  { value: 'VES', label: 'VES' },
]

/**
 * Encabezado operativo único con navegación a la izquierda y tasa BCV,
 * estado de conectividad (RNF-04) y acciones fijos a la derecha.
 */
export function OperationalTopBar({
  bcvRate,
  currencyMode = 'DUAL',
  onCurrencyModeChange,
  connectionStatus,
  lastSyncedAt,
  leftSlot,
  rightSlot,
  className = '',
}: OperationalTopBarProps) {
  const isOnline = connectionStatus === 'ONLINE'
  const staleRate = isBcvRateStale(bcvRate.updatedAt)

  return (
    <header
      className={`w-full border-b border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700 sm:px-6 ${className}`}
    >
      <div className="mx-auto flex min-h-[2.75rem] max-w-screen-2xl flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          {leftSlot}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2.5 sm:gap-3">
          {onCurrencyModeChange && (
            <div
              className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5"
              role="group"
              aria-label="Selector de visualización monetaria"
            >
              {CURRENCY_OPTIONS.map((option) => {
                const active = currencyMode === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onCurrencyModeChange(option.value)}
                    aria-pressed={active}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-brand-primary text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          )}

          <div className="flex items-center gap-1.5 rounded-lg border border-[#0D9488]/25 bg-[#0D9488]/10 px-2.5 py-1.5">
            <span className="font-semibold text-[#0D9488]">Tasa BCV:</span>
            <span className="font-bold tabular-nums text-slate-900">
              Bs. {formatBcvRate(bcvRate.rate)} / USD
            </span>
            <span className="hidden text-slate-500 sm:inline">
              · {formatShortTime(bcvRate.updatedAt)}
            </span>
          </div>

          {staleRate && (
            <span
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 font-medium text-amber-800"
              role="status"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>Tasa &gt; 24h</span>
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${
              isOnline
                ? 'border-[#0D9488]/30 bg-[#0D9488]/10 text-[#0D9488]'
                : 'border-amber-300 bg-amber-50 text-amber-800'
            }`}
            role="status"
          >
            {isOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5 shrink-0" />
                <span>En línea</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Modo Contingencia
                  {lastSyncedAt ? ` · ${formatShortTime(lastSyncedAt)}` : ''}
                </span>
              </>
            )}
          </span>

          {rightSlot}
        </div>
      </div>
    </header>
  )
}
