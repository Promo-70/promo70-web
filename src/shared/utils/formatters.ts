import type { DecimalString } from '../types/domain'

const VE_NUMBER_FORMATTER = new Intl.NumberFormat('es-VE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const VE_DATE_FORMATTER = new Intl.DateTimeFormat('es-VE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'America/Caracas',
})

const VE_DATETIME_FORMATTER = new Intl.DateTimeFormat('es-VE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Caracas',
})

/**
 * Convierte un monto decimal en texto a número de forma segura.
 */
export function parseDecimal(value: DecimalString): number {
  const normalized = value.trim().replace(',', '.')
  const parsed = Number.parseFloat(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * Calcula el equivalente en bolívares (VES) a partir de un precio en USD
 * y la tasa oficial BCV vigente, con redondeo controlado a dos decimales (RN-05).
 */
export function convertUsdToVes(
  priceUsd: DecimalString,
  rateVesPerUsd: DecimalString,
): DecimalString {
  const usd = parseDecimal(priceUsd)
  const rate = parseDecimal(rateVesPerUsd)
  const rounded = Math.round((usd * rate + Number.EPSILON) * 100) / 100
  return rounded.toFixed(2)
}

/**
 * Formatea un monto en dólares estadounidenses con separadores locales venezolanos.
 */
export function formatUsd(amount: DecimalString | number): string {
  const numeric = typeof amount === 'number' ? amount : parseDecimal(amount)
  return `USD ${VE_NUMBER_FORMATTER.format(numeric)}`
}

/**
 * Formatea un monto en bolívares con separadores locales venezolanos.
 */
export function formatVes(amount: DecimalString | number): string {
  const numeric = typeof amount === 'number' ? amount : parseDecimal(amount)
  return `Bs. ${VE_NUMBER_FORMATTER.format(numeric)}`
}

/**
 * Formatea una fecha ISO 8601 UTC según el estándar venezolano (dd/mm/aaaa).
 */
export function formatDateVe(isoDate: string): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return isoDate
  }
  return VE_DATE_FORMATTER.format(date)
}

/**
 * Formatea fecha y hora ISO 8601 UTC en zona horaria de Venezuela.
 */
export function formatDateTimeVe(isoDate: string): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return isoDate
  }
  return VE_DATETIME_FORMATTER.format(date)
}
