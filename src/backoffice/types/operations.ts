import type {
  AiOriginStatus,
  PaymentVerificationStatus,
} from '../../common/types/operational'

export type ProductGama = 'OEM' | 'Aftermarket' | 'Genérico'

export type EquivalenceType = 'Directo' | 'Condicionado'

export type CompatibilityScope = 'specific' | 'universal' | 'pending'

export type PricingMode = 'fixed' | 'cost_margin' | 'band'

export interface ProductEquivalence {
  sku: string
  brand: string
  type: EquivalenceType
}

export interface CatalogProduct {
  id: string
  sku: string
  name: string
  brand: string
  gama: ProductGama
  category?: string
  oemCode: string
  costUsd: string
  marginPercent: number
  priceUsd: string
  pricingMode?: PricingMode
  bandMinPercent?: number
  bandMaxPercent?: number
  isActive: boolean
  isKit: boolean
  kitComponents: string[]
  hasDeterminantVariable: boolean
  determinantVariableName?: string
  determinantVariableValue?: string
  compatibilityScope?: CompatibilityScope
  technicalSource?: string
  verifiedBy?: string
  equivalences: ProductEquivalence[]
  warehouseLocation: string
  stockAvailable: number
  compatibleVehicles: string
}

export interface PosCartItem {
  sku: string
  name: string
  unitPriceUsd: string
  quantity: number
  discountPercent: number
  warehouseLocation: string
  hasDeterminantVariable: boolean
  determinantVariableName?: string
  origin: AiOriginStatus
}

export interface EscalatedAiChat {
  id: string
  customerName: string
  vehicleSummary: string
  querySummary: string
  escalatedAt: string
  confidence: number
  suggestedSkus: string[]
}

export type WebOrderStatus =
  | 'RESERVADO'
  | 'PAGO_REPORTADO'
  | 'LISTO_PICKING'
  | 'EN_PREPARACION'
  | 'DESPACHADO'
  | 'INCIDENCIA_STOCK'

export interface OrderPickingItem {
  sku: string
  name: string
  quantity: number
  location: string
  picked: boolean
}

export interface WebOrder {
  id: string
  orderNumber: string
  customerName: string
  channel: 'Web B2C' | 'Portal B2B'
  status: WebOrderStatus
  paymentStatus: PaymentVerificationStatus
  totalUsd: string
  reservationMinutesLeft: number
  items: OrderPickingItem[]
  courier?: string
  trackingNumber?: string
  incidentNote?: string
  incidentSku?: string
}
