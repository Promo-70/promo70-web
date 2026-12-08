/**
 * Convierte una cadena Decimal a número finito de forma segura.
 */
function toSafeNumber(value: string | number): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * Formatea un monto en dólares estadounidenses ($XX.XX).
 */
export function formatUsd(amount: string | number): string {
  const numeric = toSafeNumber(amount)
  return `$${numeric.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

/**
 * Formatea un monto en bolívares (Bs. XX,XX).
 */
export function formatVes(amount: string | number): string {
  const numeric = toSafeNumber(amount)
  return `Bs. ${numeric.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

/**
 * Calcula la conversión de USD a VES usando la tasa BCV con redondeo a 2 decimales.
 */
export function convertUsdToVes(usdAmount: string, bcvRate: string): string {
  const usd = toSafeNumber(usdAmount)
  const rate = toSafeNumber(bcvRate)
  return (Math.round(usd * rate * 100) / 100).toFixed(2)
}

/**
 * Formatea la tasa BCV con 2 a 6 decimales según corresponda.
 */
export function formatBcvRate(rate: string): string {
  const numeric = toSafeNumber(rate)
  return numeric.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })
}

/**
 * Determina si la tasa BCV supera el umbral de antigüedad (por defecto 24 horas).
 */
export function isBcvRateStale(updatedAt: string, maxHours = 24): boolean {
  const timestamp = Date.parse(updatedAt)
  if (Number.isNaN(timestamp)) {
    return true
  }
  const diffHours = (Date.now() - timestamp) / (1000 * 60 * 60)
  return diffHours > maxHours
}

/**
 * Formatea una fecha ISO a hora corta HH:MM para indicadores de caché/tasa.
 */
export function formatShortTime(isoDate?: string): string {
  if (!isoDate) {
    return '--:--'
  }
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return '--:--'
  }
  return date.toLocaleTimeString('es-VE', {
    hour: '2-digit',
    minute: '2-digit',
  })
}
