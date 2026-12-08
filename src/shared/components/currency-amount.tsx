import type { DecimalString, ExchangeRate } from '../types/domain'
import {
  convertUsdToVes,
  formatDateVe,
  formatUsd,
  formatVes,
} from '../utils/formatters'

interface CurrencyAmountProps {
  priceUsd: DecimalString | null
  priceVes?: DecimalString | null
  exchangeRate: ExchangeRate
  showRateDate?: boolean
  size?: 'sm' | 'md' | 'lg'
  /** Texto mostrado cuando el repuesto aún no tiene precio configurado. */
  nullPriceLabel?: string
}

/**
 * Presenta precios en USD y su equivalente en VES según tasa BCV vigente.
 * Si el repuesto no tiene precio configurado, oculta importes y muestra
 * el indicador configurado (RF-04.3, RN-05, RN-19).
 */
export function CurrencyAmount({
  priceUsd,
  priceVes,
  exchangeRate,
  showRateDate = false,
  size = 'md',
  nullPriceLabel = 'Solicitar cotización',
}: CurrencyAmountProps) {
  if (priceUsd === null) {
    return (
      <span className="inline-flex items-center rounded-md border border-brand-secondary/30 bg-brand-secondary/10 px-2.5 py-1 text-xs font-semibold text-brand-secondary">
        {nullPriceLabel}
      </span>
    )
  }

  const vesAmount =
    priceVes ?? convertUsdToVes(priceUsd, exchangeRate.rateVesPerUsd)

  const usdClass =
    size === 'lg'
      ? 'text-2xl font-bold'
      : size === 'sm'
        ? 'text-sm font-bold'
        : 'text-lg font-bold'

  return (
    <div className="flex flex-col">
      <span className={`${usdClass} text-brand-black`}>
        {formatUsd(priceUsd)}
      </span>
      <span className="text-xs font-medium text-brand-secondary">
        {formatVes(vesAmount)}
      </span>
      {showRateDate ? (
        <span className="mt-0.5 text-[11px] text-brand-silver">
          Tasa {exchangeRate.source} del {formatDateVe(exchangeRate.effectiveDate)}
        </span>
      ) : null}
    </div>
  )
}
