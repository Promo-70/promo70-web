import { graphqlRequest } from '../graphql-client'

/**
 * Estados posibles de una orden de compra según schema.gql (PurchaseStatus).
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
 * Condición física de cada unidad recibida según schema.gql (ItemCondition).
 */
export type BackendItemCondition = 'AVAILABLE' | 'DAMAGED' | 'IN_CUSTODY'

/**
 * Tipos de ubicación de almacén según schema.gql (StockLocationType).
 */
export type BackendStockLocationType =
  | 'CUSTODY'
  | 'CUSTOMER'
  | 'DAMAGED'
  | 'INTERNAL'
  | 'INVENTORY_LOSS'
  | 'SUPPLIER'

/**
 * Estados de un documento de movimiento de inventario (PickingStatus).
 */
export type BackendPickingStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'COMPLETED'
  | 'CANCELLED'

/**
 * Tipos de documento de movimiento de inventario (PickingType).
 */
export type BackendPickingType =
  | 'INCOMING_CANCELLATION'
  | 'INCOMING_PURCHASE'
  | 'INCOMING_RETURN'
  | 'INTERNAL_TRANSFER'
  | 'INVENTORY_ADJUSTMENT'
  | 'OUTGOING_SALE'
  | 'OUTGOING_WARRANTY'

export interface BackendPurchaseLineProduct {
  id: string
  internalSku: string
  oemCode: string
  name: string
}

export interface BackendPurchaseLine {
  id: string
  publicId: string
  productId: string
  orderedQty: string
  receivedQty: string
  product: BackendPurchaseLineProduct
}

export interface BackendPurchaseOrder {
  id: string
  publicId: string
  orderNumber: string
  status: BackendPurchaseStatus
  totalUsd: string
  createdAt: string
  supplier: {
    id: string
    name: string
  }
  purchaseLines: ReadonlyArray<BackendPurchaseLine>
}

export interface BackendReceiptPreviewLine {
  purchaseLineId: string
  productId: string
  orderedQty: string
  receivedQty: string
  pendingQty: string
}

export interface BackendStockLocation {
  id: string
  publicId: string
  code: string
  name: string
  isActive: boolean
  isSellable: boolean
  locationType: BackendStockLocationType
  parentId: string | null
  warehouseId: string
}

export interface BackendStockLocationWhereInput {
  code?: string | null
  isActive?: boolean | null
  isSellable?: boolean | null
  locationType?: BackendStockLocationType | null
  name?: string | null
  parentId?: string | null
  publicId?: string | null
  warehouseId?: string | null
}

export interface ReceivePurchaseLineInput {
  /** Cantidad recibida (> 0, hasta 3 decimales) serializada como texto Decimal. */
  doneQty: string
  productId: string
  /** AVAILABLE (por defecto en compras), DAMAGED o IN_CUSTODY. */
  condition?: BackendItemCondition | null
  /** Ubicación opcional de la línea; por defecto usa destLocationId. */
  locationId?: string | null
  lotId?: string | null
  scannedByCamera?: boolean | null
}

export interface ReceivePurchaseInput {
  /** UUIDv7 generado por el cliente como clave de idempotencia. */
  publicId: string
  /** publicId (UUIDv7) de la orden de compra. */
  purchaseId: string
  /** ID (BigInt como texto) de la ubicación destino por defecto. */
  destLocationId: string
  lines: ReadonlyArray<ReceivePurchaseLineInput>
}

export interface BackendReceiptDifference {
  productId: string
  purchaseLineId: string
  orderedQty: string
  previouslyReceivedQty: string
  receivedNowQty: string
  shortageQty: string
  excessQty: string
}

export interface BackendStockPickingSummary {
  id: string
  publicId: string
  pickingNumber: string
  pickingType: BackendPickingType
  status: BackendPickingStatus
  completedAt: string | null
  createdAt: string
}

export interface BackendIncomingStockMove {
  id: string
  productId: string
  doneQty: string
}

export interface BackendIncomingStockPicking extends BackendStockPickingSummary {
  destLocationId: string
  destLocation: {
    id: string
    code: string
    name: string
  }
  purchase: {
    publicId: string
    orderNumber: string
    supplier: {
      name: string
    }
  } | null
  stockMoves: ReadonlyArray<BackendIncomingStockMove>
}

export interface BackendPurchaseReceipt {
  picking: BackendStockPickingSummary
  differences: ReadonlyArray<BackendReceiptDifference>
}

const RECEIVABLE_PURCHASE_ORDERS_QUERY = `
  query ReceivablePurchaseOrders($take: Int) {
    approved: purchaseOrders(status: APPROVED, take: $take) {
      id
      publicId
      orderNumber
      status
      totalUsd
      createdAt
      supplier {
        id
        name
      }
      purchaseLines {
        id
        publicId
        productId
        orderedQty
        receivedQty
        product {
          id
          internalSku
          oemCode
          name
        }
      }
    }
    partial: purchaseOrders(status: PARTIALLY_RECEIVED, take: $take) {
      id
      publicId
      orderNumber
      status
      totalUsd
      createdAt
      supplier {
        id
        name
      }
      purchaseLines {
        id
        publicId
        productId
        orderedQty
        receivedQty
        product {
          id
          internalSku
          oemCode
          name
        }
      }
    }
  }
`

const PURCHASE_RECEIPT_PREVIEW_QUERY = `
  query PurchaseReceiptPreview($purchasePublicId: ID!) {
    purchaseReceiptPreview(purchasePublicId: $purchasePublicId) {
      purchaseLineId
      productId
      orderedQty
      receivedQty
      pendingQty
    }
  }
`

const STOCK_LOCATIONS_QUERY = `
  query StockLocations($where: StockLocationWhereInput, $take: Int) {
    stockLocations(where: $where, take: $take) {
      id
      publicId
      code
      name
      isActive
      isSellable
      locationType
      parentId
      warehouseId
    }
  }
`

const PURCHASE_ORDER_DETAIL_QUERY = `
  query PurchaseOrderDetail($publicId: ID!) {
    purchaseOrder(publicId: $publicId) {
      id
      publicId
      orderNumber
      status
      totalUsd
      createdAt
      supplier {
        id
        name
      }
      purchaseLines {
        id
        publicId
        productId
        orderedQty
        receivedQty
        product {
          id
          internalSku
          oemCode
          name
        }
      }
    }
  }
`

const INCOMING_STOCK_PICKINGS_QUERY = `
  query IncomingStockPickings($type: PickingType, $skip: Int, $take: Int) {
    stockPickings(type: $type, skip: $skip, take: $take) {
      id
      publicId
      pickingNumber
      pickingType
      status
      completedAt
      createdAt
      destLocationId
      destLocation {
        id
        code
        name
      }
      purchase {
        publicId
        orderNumber
        supplier {
          name
        }
      }
      stockMoves {
        id
        productId
        doneQty
      }
    }
  }
`

const RECEIVE_PURCHASE_MUTATION = `
  mutation ReceivePurchase($input: ReceivePurchaseInput!) {
    receivePurchase(input: $input) {
      picking {
        id
        publicId
        pickingNumber
        pickingType
        status
        completedAt
        createdAt
      }
      differences {
        productId
        purchaseLineId
        orderedQty
        previouslyReceivedQty
        receivedNowQty
        shortageQty
        excessQty
      }
    }
  }
`

/**
 * Lista las órdenes de compra en estado APPROVED o PARTIALLY_RECEIVED en 1 sola petición GraphQL.
 */
export async function listReceivablePurchaseOrders(
  accessToken: string | null,
): Promise<BackendPurchaseOrder[]> {
  const data = await graphqlRequest<
    {
      approved: BackendPurchaseOrder[]
      partial: BackendPurchaseOrder[]
    },
    { take: number }
  >(
    RECEIVABLE_PURCHASE_ORDERS_QUERY,
    { take: 50 },
    { accessToken },
  )

  const combined = [...data.partial, ...data.approved]
  const seen = new Set<string>()
  const unique: BackendPurchaseOrder[] = []
  for (const order of combined) {
    if (!seen.has(order.publicId)) {
      seen.add(order.publicId)
      unique.push(order)
    }
  }

  return unique.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
}

/**
 * Obtiene el saldo pendiente por línea de una orden de compra mediante su publicId.
 */
export async function getPurchaseReceiptPreview(
  purchasePublicId: string,
  accessToken: string | null,
): Promise<BackendReceiptPreviewLine[]> {
  const data = await graphqlRequest<
    { purchaseReceiptPreview: BackendReceiptPreviewLine[] },
    { purchasePublicId: string }
  >(
    PURCHASE_RECEIPT_PREVIEW_QUERY,
    { purchasePublicId },
    { accessToken },
  )
  return data.purchaseReceiptPreview
}

const ACTIVE_LOCATIONS_CACHE_TTL_MS = 3 * 60 * 1000
let activeLocationsCache: {
  items: BackendStockLocation[]
  expiresAt: number
} | null = null

/**
 * Lista ubicaciones de almacén activas o filtradas según StockLocationWhereInput.
 * Cuando se consulta `{ isActive: true }`, reutiliza un caché en memoria (TTL 3 min) salvo `forceRefresh`.
 */
export async function listBackendStockLocations(
  where: BackendStockLocationWhereInput | undefined,
  accessToken: string | null,
  options?: { forceRefresh?: boolean },
): Promise<BackendStockLocation[]> {
  const isCacheableActiveOnly =
    Boolean(where) &&
    Object.keys(where ?? {}).length === 1 &&
    where?.isActive === true

  if (
    isCacheableActiveOnly &&
    !options?.forceRefresh &&
    activeLocationsCache &&
    Date.now() < activeLocationsCache.expiresAt
  ) {
    return activeLocationsCache.items
  }

  const data = await graphqlRequest<
    { stockLocations: BackendStockLocation[] },
    { where?: BackendStockLocationWhereInput; take: number }
  >(
    STOCK_LOCATIONS_QUERY,
    { where, take: 200 },
    { accessToken },
  )

  if (isCacheableActiveOnly) {
    activeLocationsCache = {
      items: data.stockLocations,
      expiresAt: Date.now() + ACTIVE_LOCATIONS_CACHE_TTL_MS,
    }
  }

  return data.stockLocations
}

export interface PaginatedIncomingPickingsResult {
  items: BackendIncomingStockPicking[]
  hasMore: boolean
}

/**
 * Obtiene el detalle completo de una orden de compra por su publicId (solo lectura).
 */
export async function getPurchaseOrderDetail(
  publicId: string,
  accessToken: string | null,
): Promise<BackendPurchaseOrder> {
  const data = await graphqlRequest<
    { purchaseOrder: BackendPurchaseOrder },
    { publicId: string }
  >(
    PURCHASE_ORDER_DETAIL_QUERY,
    { publicId },
    { accessToken },
  )
  return data.purchaseOrder
}

/**
 * Lista recepciones de compra (INCOMING_PURCHASE) paginadas en servidor con skip/take (patrón take + 1).
 */
export async function listIncomingStockPickings(
  accessToken: string | null,
  options?: { skip?: number; take?: number },
): Promise<PaginatedIncomingPickingsResult> {
  const skip = options?.skip ?? 0
  const pageSize = options?.take ?? 10
  const data = await graphqlRequest<
    { stockPickings: BackendIncomingStockPicking[] },
    { type: BackendPickingType; skip: number; take: number }
  >(
    INCOMING_STOCK_PICKINGS_QUERY,
    { type: 'INCOMING_PURCHASE', skip, take: pageSize + 1 },
    { accessToken },
  )
  const hasMore = data.stockPickings.length > pageSize
  return {
    items: hasMore ? data.stockPickings.slice(0, pageSize) : data.stockPickings,
    hasMore,
  }
}

/**
 * Registra una recepción total o parcial contra una orden de compra de forma idempotente (publicId UUIDv7).
 */
export async function receivePurchase(
  input: ReceivePurchaseInput,
  accessToken: string | null,
): Promise<BackendPurchaseReceipt> {
  const data = await graphqlRequest<
    { receivePurchase: BackendPurchaseReceipt },
    { input: ReceivePurchaseInput }
  >(
    RECEIVE_PURCHASE_MUTATION,
    { input },
    { accessToken },
  )
  return data.receivePurchase
}
