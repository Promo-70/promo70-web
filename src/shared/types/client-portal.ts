import type { DecimalString, PublicPart } from './domain'

export type DeliveryMethod = 'DESPACHO' | 'RETIRO_TIENDA'

export type PaymentMethod =
  | 'PAGO_MOVIL'
  | 'TRANSFERENCIA'
  | 'DIVISA_ELECTRONICA'

export type OrderStatus = 'RECIBIDO' | 'ENVIADO' | 'ENTREGADO' | 'CANCELADO'

export type PaymentVerificationStatus =
  | 'REPORTADO_PENDIENTE'
  | 'VERIFICADO'
  | 'RECHAZADO'

export interface OrderLineItem {
  part: PublicPart
  quantity: number
  unitPriceUsd: DecimalString
}

/**
 * Reclamo de garantía o devolución vinculado a una orden entregada (CU-20, CU-21, RN-11 a RN-13).
 */
export interface WarrantyClaim {
  publicId: string
  orderPublicId: string
  quantity: number
  declaredReason: string
  evidenceFileName: string
  status: 'EN_REVISION' | 'RESUELTO'
  createdAt: string
  /** Dictamen técnico separado del motivo declarado (RN-12). */
  technicalVerdict?: string
  creditNoteCode?: string
  creditNoteUsd?: DecimalString
  creditNoteVes?: DecimalString
  creditNoteRate?: DecimalString
}

/**
 * Pedido en línea del cliente con totales y tasa congelados (RN-04, UI-WEB-004/005/006).
 */
export interface ClientOrder {
  publicId: string
  orderNumber: string
  createdAt: string
  status: OrderStatus
  statusUpdatedAt: string
  deliveryMethod: DeliveryMethod
  deliveryAddress?: string
  receiverName?: string
  items: OrderLineItem[]
  totalUsd: DecimalString
  totalVes: DecimalString
  frozenRateVesPerUsd: DecimalString
  paymentStatus: PaymentVerificationStatus
  paymentMethod: PaymentMethod
  paymentReference: string
  receiptFileName: string
  /** Fecha límite de cobertura de garantía (RN-11). */
  warrantyExpiresAt?: string
  claims: WarrantyClaim[]
}

/**
 * Pago reportado por el cliente sobre una orden a crédito (RN-07, UI-WEB-007).
 */
export interface ReportedCreditPayment {
  publicId: string
  creditOrderId: string
  amountUsd: DecimalString
  method: PaymentMethod
  reference: string
  description: string
  receiptFileName: string
  status: PaymentVerificationStatus
  reportedAt: string
}

/**
 * Orden a crédito visible en el Estado de cuenta del cliente (CU-30, CU-31).
 */
export interface CreditOrderAccount {
  publicId: string
  orderNumber: string
  issuedAt: string
  dueDate: string
  totalUsd: DecimalString
  pendingBalanceUsd: DecimalString
  isOverdue: boolean
  reportedPayments: ReportedCreditPayment[]
}
