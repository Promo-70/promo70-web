/**
 * Modos de visualización monetaria permitidos en la interfaz.
 */
export type CurrencyDisplayMode = 'USD' | 'VES' | 'DUAL'

/**
 * Información de la tasa oficial BCV vigente.
 * Los valores numéricos se manejan como texto para preservar precisión Decimal.
 */
export interface BcvRateInfo {
  rate: string
  updatedAt: string
}

/**
 * Estado de conectividad de la aplicación según RNF-04.
 */
export type ConnectionStatus = 'ONLINE' | 'OFFLINE'

/**
 * Estado de origen/validación para elementos asistidos por IA (RN-18).
 */
export type AiOriginStatus = 'AI_SUGGESTION' | 'CONFIRMED'

/**
 * Estado de conciliación de pagos reportados vs verificados (RN-07).
 */
export type PaymentVerificationStatus = 'REPORTED' | 'VERIFIED' | 'OBSERVED'

/**
 * Formato de código de error homologado ÁREA-NNN.
 */
export type HomologatedErrorCode = `${string}-${string}`

/**
 * Severidad visual de la alerta de error homologado.
 */
export type ErrorSeverity = 'error' | 'warning' | 'info'

/**
 * Estructura estandarizada de error de negocio o validación.
 */
export interface AppError {
  code: HomologatedErrorCode
  title?: string
  message: string
  actionLabel?: string
  traceId?: string
  severity?: ErrorSeverity
}
