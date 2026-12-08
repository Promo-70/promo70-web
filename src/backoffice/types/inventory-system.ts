import type { InternalRole } from './auth'

export interface InventoryStockRow {
  id: string
  sku: string
  name: string
  warehouse: string
  aisle: string
  shelf: string
  level: string
  physicalTotal: number
  reserved: number
  damaged: number
  custody: number
  reorderPoint: number
}

export interface KardexMovement {
  id: string
  sku: string
  date: string
  type:
    | 'COMPRA'
    | 'VENTA'
    | 'RESERVA'
    | 'AJUSTE'
    | 'TRANSFERENCIA'
    | 'DEVOLUCION'
  quantityDelta: number
  resultingBalance: number
  referenceDoc: string
  userEmail: string
}

export interface PurchaseSuggestion {
  id: string
  sku: string
  name: string
  currentStock: number
  reorderPoint: number
  suggestedQty: number
  supplierName: string
  unitCostUsd: string
  leadTimeDays: number
  reason: string
  confidence: number
  converted: boolean
}

export interface PurchaseOrderItem {
  code: string
  name: string
  qty: number
  unitCostUsd: string
}

export interface PurchaseOrder {
  id: string
  poNumber: string
  supplierName: string
  supplierRif?: string
  paymentCondition?: string
  notes?: string
  status: 'BORRADOR' | 'EMITIDA' | 'PARCIAL' | 'RECIBIDA' | 'CANCELADA'
  totalUsd: string
  createdAt: string
  itemsCount: number
  items?: ReadonlyArray<PurchaseOrderItem>
}

export interface SupplierRecord {
  id: string
  name: string
  rif: string
  leadTimeDays: number
  phone: string
  email?: string
  category?: string
  rating: string
}

export interface RmaRequest {
  id: string
  rmaNumber: string
  invoiceNumber: string
  customerName: string
  sku: string
  productName: string
  quantity?: number
  diagnosisNotes?: string
  reasonType: 'INCOMPATIBILIDAD_SELLADA' | 'FALLA_FABRICA' | 'DEFECTO_FABRICA'
  status:
    | 'SOLICITADO'
    | 'EN_EVALUACION'
    | 'APROBADO_STOCK'
    | 'APROBADO_CUARENTENA'
    | 'RECHAZADO'
  submittedAt: string
  resolvedAt?: string
  compensationType?: 'NOTA_CREDITO' | 'REEMPLAZO_FISICO'
  creditNoteNumber?: string
  rejectionReason?: string
}

export interface QuarantineItem {
  id: string
  rmaNumber: string
  sku: string
  productName: string
  supplierName: string
  defectNotes: string
  supplierClaimNumber?: string
  resolvedAt?: string
  status: 'EN_CUARENTENA' | 'RECLAMO_PROVEEDOR' | 'RESUELTO'
}

export interface AuditLogEntry {
  id: string
  timestamp: string
  userEmail: string
  role: InternalRole
  action: string
  entity: string
  diffSummary: string
  ipAddress: string
}

export interface SystemUserRecord {
  id: string
  fullName: string
  email: string
  role: InternalRole
  isActive: boolean
}
