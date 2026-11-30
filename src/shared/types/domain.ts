/**
 * Monto decimal serializado como texto según el escalar Decimal de GraphQL.
 */
export type DecimalString = string

/**
 * Tasa de cambio oficial del BCV vigente en el sistema.
 */
export interface ExchangeRate {
  rateVesPerUsd: DecimalString
  effectiveDate: string
  source: 'BCV'
}

/**
 * Estado de disponibilidad autorizado para vistas públicas y portal de clientes (RN-19).
 */
export type AvailabilityStatus = 'DISPONIBLE' | 'POCAS_UNIDADES' | 'AGOTADO'

/**
 * Fuente técnica documentada que respalda una compatibilidad o equivalencia (RN-02).
 */
export interface TechnicalSource {
  title: string
  version: string
  page: string
  excerpt?: string
}

/**
 * Representación pública de un repuesto sin exponer costos, márgenes ni ubicaciones (RN-19).
 */
export interface PublicPart {
  publicId: string
  code: string
  alternateCodes: string[]
  name: string
  brand: string
  category: string
  availability: AvailabilityStatus
  priceUsd: DecimalString | null
  promotionDiscountPercent?: number
  determinantVariableName?: string
  determinantVariableValue?: string
  source: TechnicalSource
}

/**
 * Vehículo guardado por el cliente en su perfil para filtrado rápido (CU-24).
 */
export interface SavedVehicle {
  publicId: string
  alias: string
  brand: string
  model: string
  year: number
  engine: string
  plate?: string
}

/**
 * Sesión activa de un cliente autenticado en la plataforma web.
 */
export interface ClientSession {
  publicId: string
  fullName: string
  email: string
  role: 'CLIENTE' | 'TALLER'
  hasCreditAccount: boolean
  contactPermission: boolean
  contactPermissionUpdatedAt?: string
}
