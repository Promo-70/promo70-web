import { graphqlRequest } from '../graphql-client'

/**
 * Estado posible de una orden de compra según el esquema GraphQL (`PurchaseStatus`).
 */
export type BackendPurchaseStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'PARTIALLY_RECEIVED'
  | 'RECEIVED'
  | 'CANCELLED'

/**
 * Moneda registrada en el backend (`Currency`).
 */
export interface BackendCurrency {
  id: string
  publicId: string
  code: string
  name: string
  symbol: string
  isBase: boolean
  isActive: boolean
}

/**
 * Proveedor activo de tipo SUPPLIER o BOTH retornado por `suppliers`.
 */
export interface BackendSupplier {
  id: string
  publicId: string
  name: string
  taxId: string | null
  phone: string | null
  email: string | null
  supplierLeadTimeDays: number | null
  supplierConditions: string | null
  isActive: boolean
}

/**
 * Sugerencia de reposición por debajo del punto de pedido (`SE-05`).
 */
export interface BackendRepositionSuggestion {
  productId: string
  productName: string
  internalSku: string
  warehouseId: string
  preferredSupplierId: string | null
  available: string
  pending: string
  minQty: string
  maxQty: string
  rotationIndex: string | null
  suggestedQty: string
}

/**
 * Línea de una orden de compra (`PurchaseLine`).
 */
export interface BackendPurchaseLine {
  id: string
  publicId: string
  productId: string
  orderedQty: string
  receivedQty: string
  unitCostUsd: string | null
  subtotalUsd: string
  subtotalWithTaxUsd: string
  product?: {
    id: string
    publicId: string
    internalSku: string
    name: string
  } | null
}

/**
 * Registro de historial de una orden de compra (`PurchaseHistoryEntry`).
 */
export interface BackendPurchaseHistoryEntry {
  action: string
  createdAt: string
  reason: string | null
  username: string | null
}

/**
 * Orden de compra resumida para listados (`purchaseOrders`).
 */
export interface BackendPurchaseOrderSummary {
  id: string
  publicId: string
  orderNumber: string
  status: BackendPurchaseStatus
  subtotalUsd: string
  taxTotalUsd: string
  totalUsd: string
  exchangeRateValue: string
  justification: string | null
  reviewReason: string | null
  reviewedAt: string | null
  createdAt: string
  updatedAt: string
  supplier: {
    id: string
    publicId: string
    name: string
    taxId: string | null
  }
  currency: {
    id: string
    code: string
    symbol: string
  }
  purchaseLines: ReadonlyArray<{
    id: string
    publicId: string
    productId: string
    orderedQty: string
    receivedQty: string
    unitCostUsd: string | null
    subtotalUsd: string
  }>
}

/**
 * Orden de compra detallada (`purchaseOrder`).
 */
export interface BackendPurchaseOrderDetail {
  id: string
  publicId: string
  orderNumber: string
  status: BackendPurchaseStatus
  subtotalUsd: string
  taxTotalUsd: string
  totalUsd: string
  exchangeRateValue: string
  justification: string | null
  reviewReason: string | null
  reviewedAt: string | null
  createdAt: string
  updatedAt: string
  supplier: {
    id: string
    publicId: string
    name: string
    taxId: string | null
    phone: string | null
    email: string | null
    supplierLeadTimeDays: number | null
    supplierConditions: string | null
  }
  currency: {
    id: string
    code: string
    name: string
    symbol: string
  }
  purchaseLines: ReadonlyArray<BackendPurchaseLine>
  history: ReadonlyArray<BackendPurchaseHistoryEntry>
}

/**
 * Resultado de la mutación `issuePurchaseOrder`.
 */
export interface IssuedPurchaseOrder {
  id: string
  publicId: string
  orderNumber: string
  status: BackendPurchaseStatus
  subtotalUsd: string
  taxTotalUsd: string
  totalUsd: string
  createdAt: string
}

/**
 * Línea de entrada para emitir una orden de compra (`PurchaseOrderLineInput`).
 * Los montos y cantidades se serializan como texto (`Decimal`).
 */
export interface IssuePurchaseOrderLineInput {
  productId: string
  orderedQty: string
  unitCostUsd: string
}

/**
 * Payload de la mutación `issuePurchaseOrder` (`IssuePurchaseOrderInput`).
 */
export interface IssuePurchaseOrderInput {
  publicId: string
  supplierId: string
  currencyId: string
  justification?: string | null
  lines: ReadonlyArray<IssuePurchaseOrderLineInput>
}

export interface FetchRepositionSuggestionsParams {
  warehouseId?: string | null
  skip?: number
  take?: number
  accessToken: string
  signal?: AbortSignal
}

export interface FetchSuppliersParams {
  skip?: number
  take?: number
  accessToken: string
  signal?: AbortSignal
}

export interface FetchCurrenciesParams {
  onlyActive?: boolean
  skip?: number
  take?: number
  accessToken: string
  signal?: AbortSignal
}

export interface FetchPurchaseOrdersParams {
  status?: BackendPurchaseStatus | null
  supplierId?: string | null
  skip?: number
  take?: number
  accessToken: string
  signal?: AbortSignal
}

export interface FetchPurchaseOrderByPublicIdParams {
  publicId: string
  accessToken: string
  signal?: AbortSignal
}

export interface IssuePurchaseOrderParams {
  input: IssuePurchaseOrderInput
  accessToken: string
  signal?: AbortSignal
}

/**
 * Datos para crear un proveedor mediante la mutación `createPartner` (`partnerType: 'SUPPLIER'`).
 */
export interface CreateSupplierPartnerInput {
  name: string
  taxId?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  supplierLeadTimeDays?: number | null
  supplierConditions?: string | null
}

export interface CreateSupplierPartnerParams {
  input: CreateSupplierPartnerInput
  accessToken: string
  signal?: AbortSignal
}

const REPOSITION_SUGGESTIONS_QUERY = `
  query RepositionSuggestions($warehouseId: BigInt, $skip: Int, $take: Int) {
    repositionSuggestions(warehouseId: $warehouseId, skip: $skip, take: $take) {
      productId
      productName
      internalSku
      warehouseId
      preferredSupplierId
      available
      pending
      minQty
      maxQty
      rotationIndex
      suggestedQty
    }
  }
`

const SUPPLIERS_QUERY = `
  query Suppliers($skip: Int, $take: Int) {
    suppliers(skip: $skip, take: $take) {
      id
      publicId
      name
      taxId
      phone
      email
      supplierLeadTimeDays
      supplierConditions
      isActive
    }
  }
`

const CURRENCIES_QUERY = `
  query Currencies($where: CurrencyWhereInput, $skip: Int, $take: Int) {
    currencies(where: $where, skip: $skip, take: $take) {
      id
      publicId
      code
      name
      symbol
      isBase
      isActive
    }
  }
`

const PURCHASE_ORDERS_QUERY = `
  query PurchaseOrders(
    $status: PurchaseStatus
    $supplierId: BigInt
    $skip: Int
    $take: Int
  ) {
    purchaseOrders(
      status: $status
      supplierId: $supplierId
      skip: $skip
      take: $take
    ) {
      id
      publicId
      orderNumber
      status
      subtotalUsd
      taxTotalUsd
      totalUsd
      exchangeRateValue
      justification
      reviewReason
      reviewedAt
      createdAt
      updatedAt
      supplier {
        id
        publicId
        name
        taxId
      }
      currency {
        id
        code
        symbol
      }
      purchaseLines {
        id
        publicId
        productId
        orderedQty
        receivedQty
        unitCostUsd
        subtotalUsd
      }
    }
  }
`

const PURCHASE_ORDER_BY_PUBLIC_ID_QUERY = `
  query PurchaseOrderByPublicId($publicId: ID!) {
    purchaseOrder(publicId: $publicId) {
      id
      publicId
      orderNumber
      status
      subtotalUsd
      taxTotalUsd
      totalUsd
      exchangeRateValue
      justification
      reviewReason
      reviewedAt
      createdAt
      updatedAt
      supplier {
        id
        publicId
        name
        taxId
        phone
        email
        supplierLeadTimeDays
        supplierConditions
      }
      currency {
        id
        code
        name
        symbol
      }
      purchaseLines {
        id
        publicId
        productId
        orderedQty
        receivedQty
        unitCostUsd
        subtotalUsd
        subtotalWithTaxUsd
        product {
          id
          publicId
          internalSku
          name
        }
      }
      history {
        action
        createdAt
        reason
        username
      }
    }
  }
`

const ISSUE_PURCHASE_ORDER_MUTATION = `
  mutation IssuePurchaseOrder($input: IssuePurchaseOrderInput!) {
    issuePurchaseOrder(input: $input) {
      id
      publicId
      orderNumber
      status
      subtotalUsd
      taxTotalUsd
      totalUsd
      createdAt
    }
  }
`

const CREATE_SUPPLIER_PARTNER_MUTATION = `
  mutation CreateSupplierPartner($input: PartnerCreateInput!) {
    createPartner(input: $input) {
      id
      publicId
      name
      taxId
      phone
      email
      supplierLeadTimeDays
      supplierConditions
      isActive
    }
  }
`

/**
 * Consulta sugerencias de reposición de repuestos por debajo de su punto de pedido (`purchasing.suggestion.read`).
 */
export async function fetchRepositionSuggestions({
  warehouseId = null,
  skip = 0,
  take = 50,
  accessToken,
  signal,
}: FetchRepositionSuggestionsParams): Promise<BackendRepositionSuggestion[]> {
  const data = await graphqlRequest<
    { repositionSuggestions: BackendRepositionSuggestion[] },
    { warehouseId?: string; skip: number; take: number }
  >(
    REPOSITION_SUGGESTIONS_QUERY,
    {
      warehouseId: warehouseId ?? undefined,
      skip,
      take,
    },
    { accessToken, signal },
  )
  return data.repositionSuggestions
}

/**
 * Consulta el listado de proveedores activos ordenados por nombre (`purchasing.supplier.read`).
 */
export async function fetchSuppliers({
  skip = 0,
  take = 100,
  accessToken,
  signal,
}: FetchSuppliersParams): Promise<BackendSupplier[]> {
  const data = await graphqlRequest<
    { suppliers: BackendSupplier[] },
    { skip: number; take: number }
  >(
    SUPPLIERS_QUERY,
    { skip, take },
    { accessToken, signal },
  )
  return data.suppliers
}

/**
 * Consulta las monedas registradas en el backend para resolver `currencyId` sin valores fijos.
 */
export async function fetchCurrencies({
  onlyActive = true,
  skip = 0,
  take = 20,
  accessToken,
  signal,
}: FetchCurrenciesParams): Promise<BackendCurrency[]> {
  const data = await graphqlRequest<
    { currencies: BackendCurrency[] },
    { where?: { isActive: boolean }; skip: number; take: number }
  >(
    CURRENCIES_QUERY,
    {
      where: onlyActive ? { isActive: true } : undefined,
      skip,
      take,
    },
    { accessToken, signal },
  )
  return data.currencies
}

/**
 * Consulta el historial de órdenes de compra, más recientes primero (`purchasing.order.read`).
 */
export async function fetchPurchaseOrders({
  status = null,
  supplierId = null,
  skip = 0,
  take = 50,
  accessToken,
  signal,
}: FetchPurchaseOrdersParams): Promise<BackendPurchaseOrderSummary[]> {
  const data = await graphqlRequest<
    { purchaseOrders: BackendPurchaseOrderSummary[] },
    {
      status?: BackendPurchaseStatus
      supplierId?: string
      skip: number
      take: number
    }
  >(
    PURCHASE_ORDERS_QUERY,
    {
      status: status ?? undefined,
      supplierId: supplierId ?? undefined,
      skip,
      take,
    },
    { accessToken, signal },
  )
  return data.purchaseOrders
}

/**
 * Consulta el detalle completo de una orden de compra por su `publicId` (`purchasing.order.read`).
 */
export async function fetchPurchaseOrderByPublicId({
  publicId,
  accessToken,
  signal,
}: FetchPurchaseOrderByPublicIdParams): Promise<BackendPurchaseOrderDetail> {
  const data = await graphqlRequest<
    { purchaseOrder: BackendPurchaseOrderDetail },
    { publicId: string }
  >(PURCHASE_ORDER_BY_PUBLIC_ID_QUERY, { publicId }, { accessToken, signal })
  return data.purchaseOrder
}

/**
 * Emite una nueva orden de compra en estado `PENDING_APPROVAL` (`purchasing.order.create`).
 * El `publicId` (UUIDv7) garantiza idempotencia ante reintentos.
 */
export async function issuePurchaseOrder({
  input,
  accessToken,
  signal,
}: IssuePurchaseOrderParams): Promise<IssuedPurchaseOrder> {
  const data = await graphqlRequest<
    { issuePurchaseOrder: IssuedPurchaseOrder },
    { input: IssuePurchaseOrderInput }
  >(ISSUE_PURCHASE_ORDER_MUTATION, { input }, { accessToken, signal })
  return data.issuePurchaseOrder
}

/**
 * Registra un nuevo proveedor activo mediante `createPartner` (`partners.partner.create`).
 */
export async function createSupplierPartner({
  input,
  accessToken,
  signal,
}: CreateSupplierPartnerParams): Promise<BackendSupplier> {
  const data = await graphqlRequest<
    { createPartner: BackendSupplier },
    {
      input: {
        partnerType: 'SUPPLIER'
        name: string
        taxId?: string | null
        phone?: string | null
        email?: string | null
        address?: string | null
        supplierLeadTimeDays?: number | null
        supplierConditions?: string | null
        isActive: true
      }
    }
  >(
    CREATE_SUPPLIER_PARTNER_MUTATION,
    {
      input: {
        partnerType: 'SUPPLIER',
        name: input.name,
        taxId: input.taxId ?? undefined,
        phone: input.phone ?? undefined,
        email: input.email ?? undefined,
        address: input.address ?? undefined,
        supplierLeadTimeDays: input.supplierLeadTimeDays ?? undefined,
        supplierConditions: input.supplierConditions ?? undefined,
        isActive: true,
      },
    },
    { accessToken, signal },
  )
  return data.createPartner
}


/**
 * Resultado retornado al aprobar o rechazar una orden de compra (`SE-06`).
 */
export interface PurchaseReviewResult {
  publicId: string
  status: BackendPurchaseStatus
  reviewedAt: string | null
  reviewReason: string | null
}

export interface ReviewPurchaseOrderParams {
  publicId: string
  reason: string
  accessToken: string
  signal?: AbortSignal
}

const APPROVE_PURCHASE_ORDER_MUTATION = `
  mutation ApprovePurchaseOrder($publicId: ID!, $reason: String) {
    approvePurchaseOrder(publicId: $publicId, reason: $reason) {
      publicId
      status
      reviewedAt
      reviewReason
    }
  }
`

const REJECT_PURCHASE_ORDER_MUTATION = `
  mutation RejectPurchaseOrder($publicId: ID!, $reason: String) {
    rejectPurchaseOrder(publicId: $publicId, reason: $reason) {
      publicId
      status
      reviewedAt
      reviewReason
    }
  }
`

/**
 * Aprueba una orden de compra pendiente (`purchasing.order.approve`).
 * Requiere `reason` obligatorio; sobre el límite de monto también requiere autorización sin límite.
 */
export async function approvePurchaseOrder({
  publicId,
  reason,
  accessToken,
  signal,
}: ReviewPurchaseOrderParams): Promise<PurchaseReviewResult> {
  const data = await graphqlRequest<
    { approvePurchaseOrder: PurchaseReviewResult },
    { publicId: string; reason: string }
  >(
    APPROVE_PURCHASE_ORDER_MUTATION,
    { publicId, reason: reason.trim() },
    { accessToken, signal },
  )
  return data.approvePurchaseOrder
}

/**
 * Rechaza una orden de compra pendiente (`purchasing.order.approve`).
 * Requiere `reason` obligatorio que se guarda en auditoría.
 */
export async function rejectPurchaseOrder({
  publicId,
  reason,
  accessToken,
  signal,
}: ReviewPurchaseOrderParams): Promise<PurchaseReviewResult> {
  const data = await graphqlRequest<
    { rejectPurchaseOrder: PurchaseReviewResult },
    { publicId: string; reason: string }
  >(
    REJECT_PURCHASE_ORDER_MUTATION,
    { publicId, reason: reason.trim() },
    { accessToken, signal },
  )
  return data.rejectPurchaseOrder
}