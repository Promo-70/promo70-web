import { createContext, useContext } from 'react'
import type {
  B2bAccount,
  B2bCreditRequest,
  BcvRateHistoryEntry,
  FiscalInvoiceRecord,
  ReportedPayment,
} from '../types/finance'
import type {
  AuditLogEntry,
  InventoryStockRow,
  KardexMovement,
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseSuggestion,
  QuarantineItem,
  RmaRequest,
  SupplierRecord,
  SystemUserRecord,
} from '../types/inventory-system'
import type {
  CatalogProduct,
  PosCartItem,
  WebOrder,
} from '../types/operations'
import type { InternalRole } from '../types/auth'

export interface OfflinePosTransaction {
  idempotencyKey: string
  actionType: 'COBRO_DIRECTO' | 'RESERVA_TEMPORAL'
  customerName: string
  customerType: string
  items: PosCartItem[]
  subtotalUsd: string
  ivaUsd: string
  totalUsd: string
  cachedBcvRate?: string
  queuedAt: string
}

export type OfflineConflictType = 'STOCK' | 'RATE' | 'BOTH'
export type OfflineConflictStatus = 'PENDING_REVIEW' | 'PENDING_FINANCE'

export interface OfflineConflictStockIssue {
  sku: string
  name: string
  requestedQty: number
  availableSellable: number
}

export interface OfflineConflictRecord {
  id: string
  transaction: OfflinePosTransaction
  type: OfflineConflictType
  status: OfflineConflictStatus
  stockIssues: ReadonlyArray<OfflineConflictStockIssue>
  cachedBcvRate: string
  currentBcvRate: string
  conflictingOrderNumber?: string
  conflictingCustomer?: string
  conflictingPaymentStatus?: string
}

export interface PrefilledCreditNote {
  invoiceNumber: string
  amountUsd: string
  reason: string
}

export interface SystemParams {
  reservationMinutes: number
  minMarginPercent: number
}

export interface BackofficeDataContextValue {
  // Estado centralizado
  products: CatalogProduct[]
  orders: WebOrder[]
  payments: ReportedPayment[]
  bcvHistory: BcvRateHistoryEntry[]
  invoices: FiscalInvoiceRecord[]
  prefilledCreditNote: PrefilledCreditNote | null
  b2bAccounts: B2bAccount[]
  b2bRequests: B2bCreditRequest[]
  stockRows: InventoryStockRow[]
  kardex: KardexMovement[]
  purchaseSuggestions: PurchaseSuggestion[]
  purchaseOrders: PurchaseOrder[]
  suppliers: SupplierRecord[]
  rmaRequests: RmaRequest[]
  quarantineItems: QuarantineItem[]
  auditLogs: AuditLogEntry[]
  systemUsers: SystemUserRecord[]
  systemParams: SystemParams
  offlinePosQueue: OfflinePosTransaction[]
  offlineConflicts: OfflineConflictRecord[]
  aiDrawerOpen: boolean
  setAiDrawerOpen: (open: boolean) => void
  registerPosAiAddHandler: (
    handler: ((product: CatalogProduct) => void) | null,
  ) => void
  requestAddAiProductToPos: (product: CatalogProduct) => void
  dailySalesUsd: string
  lastSyncNotice: string | null
  clearLastSyncNotice: () => void

  // Acciones cruzadas
  simulateOfflineStockClash: () => void
  simulateOfflineRateChange: (newRate?: number) => void
  resolveConflictReleaseWebReservation: (conflictId: string) => void
  resolveConflictSubstituteEquivalent: (
    conflictId: string,
    originalSku: string,
    replacementSku: string,
  ) => void
  resolveConflictRequestWarehouseTransfer: (conflictId: string) => void
  resolveConflictConsolidatePhysicalSale: (conflictId: string) => void
  resolveConflictBcvRate: (
    conflictId: string,
    mode: 'keep_original_rate' | 'apply_current_rate',
  ) => void
  resolveOrderIncidentWithEquivalent: (
    orderId: string,
    originalSku: string,
    replacementSku: string,
  ) => void
  resolveOrderIncidentWithTransfer: (orderId: string) => void
  sendConflictToFinanceApproval: (conflictId: string) => void
  approveFinanceRateConflict: (conflictId: string) => void
  upsertProduct: (product: CatalogProduct, isEdit: boolean) => void
  approvePayment: (paymentId: string, idempotencyKey: string) => void
  observePayment: (paymentId: string, reason: string) => void
  updateManualBcvRate: (newRate: string) => void
  submitPosSale: (tx: Omit<OfflinePosTransaction, 'queuedAt'> & { isOffline: boolean }) => void
  toggleOrderItemPicked: (orderId: string, sku: string) => void
  dispatchOrder: (orderId: string, courier: string, trackingNumber: string) => void
  toggleInvoiceIgtf: (invoiceId: string) => void
  emitInvoice: (invoiceId: string, idempotencyKey: string) => void
  emitFiscalNote: (
    invoiceId: string,
    type: 'NC' | 'ND',
    amountUsd: string,
    reason: string,
  ) => void
  clearPrefilledCreditNote: () => void
  registerB2bPayment: (
    accountId: string,
    invoiceId: string,
    installment: {
      method: string
      destinationAccount: string
      currency: 'USD' | 'VES'
      amountPaidOriginal: string
      exchangeRateBcv: string
      amountAppliedUsd: number
      reference: string
    },
  ) => void
  temporaryUnlockB2b: (accountId: string) => void
  decideB2bRequest: (
    requestId: string,
    decision: 'APROBADO' | 'RECHAZADO',
  ) => void
  recordCycleCount: (stockId: string, countedQty: number, notes: string) => void
  recordBatchCycleCount: (
    entries: ReadonlyArray<{ stockId: string; countedQty: number }>,
    zoneLabel: string,
    notes: string,
  ) => void
  updateSuggestionQty: (id: string, qty: number) => void
  convertSuggestionToPo: (suggestionId: string) => string | null
  createPurchaseOrder: (params: {
    supplierName: string
    supplierRif: string
    paymentCondition: string
    notes: string
    items: ReadonlyArray<PurchaseOrderItem>
    suggestionIdsToMark?: ReadonlyArray<string>
  }) => PurchaseOrder
  emitPurchaseOrder: (poId: string) => void
  addSupplier: (supplier: Omit<SupplierRecord, 'id'>) => void
  receivePurchaseOrder: (params: {
    poNumber: string
    supplierInvoice: string
    sku: string
    qty: number
    location: string
  }) => void
  transferStock: (sku: string, origin: string, dest: string, qty: number) => void
  adjustStock: (
    sku: string,
    direction: 'ENTRADA' | 'SALIDA',
    qty: number,
    reason: string,
    notes: string,
  ) => void
  createWarrantyRequest: (params: {
    invoiceNumber: string
    customerName: string
    sku: string
    productName: string
    quantity: number
    reasonType: RmaRequest['reasonType']
    diagnosisNotes: string
  }) => RmaRequest
  decideRma: (
    rmaId: string,
    decision: 'APROBADO_STOCK' | 'APROBADO_CUARENTENA' | 'RECHAZADO',
    options?: {
      compensationType?: 'NOTA_CREDITO' | 'REEMPLAZO_FISICO'
      rejectionReason?: string
    },
  ) => string | undefined
  advanceQuarantineStatus: (id: string, supplierClaimNumber?: string) => void
  addSystemUser: (fullName: string, email: string, role: InternalRole) => void
  toggleSystemUserActive: (id: string) => void
  updateSystemUserRole: (
    id: string,
    role: InternalRole,
    roleLabel?: string,
  ) => void
  updateSystemParams: (reservationMinutes: number, minMarginPercent: number) => void
  recordAuditEvent: (action: string, entity: string, diffSummary: string) => void
}

export const BackofficeDataContext =
  createContext<BackofficeDataContextValue | null>(null)

export function useBackofficeData(): BackofficeDataContextValue {
  const ctx = useContext(BackofficeDataContext)
  if (!ctx) {
    throw new Error(
      'useBackofficeData debe utilizarse dentro de BackofficeDataProvider',
    )
  }
  return ctx
}
