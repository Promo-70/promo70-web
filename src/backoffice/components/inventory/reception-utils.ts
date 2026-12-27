import type {
  BackendItemCondition,
  BackendPurchaseStatus,
  BackendStockLocation,
} from '../../../common/api/domains/inventory-api'

export interface EditableReceiptLine {
  rowKey: string
  purchaseLineId: string
  productId: string
  sku: string
  name: string
  orderedQty: string
  receivedQty: string
  pendingQty: string
  doneQty: string
  condition: Extract<BackendItemCondition, 'AVAILABLE' | 'DAMAGED'>
  locationId: string
}

export const STATUS_BADGE_MAP: Record<
  Extract<BackendPurchaseStatus, 'APPROVED' | 'PARTIALLY_RECEIVED'>,
  { label: string; className: string }
> = {
  APPROVED: {
    label: 'Aprobada',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  PARTIALLY_RECEIVED: {
    label: 'Parcialmente recibida',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
}

export const PICKING_STATUS_LABELS: Record<string, string> = {
  COMPLETED: 'Completada',
  PENDING: 'Pendiente',
  DRAFT: 'Borrador',
  CANCELLED: 'Anulada',
}

export function formatQty(value: string): string {
  const num = Number(value)
  if (!Number.isFinite(num)) {
    return value
  }
  return num.toLocaleString('es-VE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  })
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }
  return date.toLocaleString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function isSellableLocation(loc: BackendStockLocation): boolean {
  return loc.isActive && loc.locationType === 'INTERNAL' && loc.isSellable
}

export function isDamagedLocation(loc: BackendStockLocation): boolean {
  return loc.isActive && loc.locationType === 'DAMAGED'
}
