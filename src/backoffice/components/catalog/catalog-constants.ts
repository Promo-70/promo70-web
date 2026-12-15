import type { BackendProduct } from '../../../common/api/domains/catalog-api'
import type {
  DraftAlternateCodeInput,
  DraftCompatibilityInput,
  DraftEquivalenceInput,
} from '../../services/catalog-service'
import type {
  CatalogProduct,
  CompatibilityScope,
  ProductGama,
} from '../../types/operations'
import { inferProductCategory } from '../../utils/vehicle-filters'

export const EXPLICIT_CATEGORIES = [
  'Frenos',
  'Filtros',
  'Suspensión',
  'Encendido',
  'Motor',
  'Refrigeración',
  'Transmisión',
  'Electricidad',
  'Otros',
] as const

export interface ProductFormState {
  sku: string
  name: string
  brand: string
  manufacturerId: string
  category: string
  categoryId: string
  unitMeasureId: string
  oemCode: string
  costUsd: string
  marginPercent: number
  priceUsd: string
  isActive: boolean
  compatibilityScope: CompatibilityScope
  newAlternateCodes: DraftAlternateCodeInput[]
  newCompatibilities: DraftCompatibilityInput[]
  newEquivalences: DraftEquivalenceInput[]
}

export interface KitComponentDraft {
  sku: string
  name: string
  unitCostUsd: string
  qty: number
}

export interface KitFormState {
  sku: string
  name: string
  brand: string
  gama: ProductGama
  compatibleVehicles: string
  marginPercent: number
  priceUsd: string
  isActive: boolean
}

export function createEmptyFormState(defaults?: {
  categoryId?: string
  categoryName?: string
  unitMeasureId?: string
  manufacturerId?: string
  manufacturerName?: string
}): ProductFormState {
  return {
    sku: '',
    name: '',
    brand: defaults?.manufacturerName ?? '',
    manufacturerId: defaults?.manufacturerId ?? '',
    category: defaults?.categoryName ?? 'Frenos',
    categoryId: defaults?.categoryId ?? '',
    unitMeasureId: defaults?.unitMeasureId ?? '',
    oemCode: '',
    costUsd: '0.00',
    marginPercent: 30,
    priceUsd: '0.00',
    isActive: true,
    compatibilityScope: 'specific',
    newAlternateCodes: [],
    newCompatibilities: [],
    newEquivalences: [],
  }
}

export function createEmptyKitFormState(): KitFormState {
  return {
    sku: '',
    name: '',
    brand: '',
    gama: 'OEM',
    compatibleVehicles: '',
    marginPercent: 30,
    priceUsd: '0.00',
    isActive: true,
  }
}

export function productToFormState(
  product: CatalogProduct,
  raw?: BackendProduct,
): ProductFormState {
  return {
    sku: product.sku,
    name: product.name,
    brand: raw?.manufacturer?.name ?? product.brand,
    manufacturerId: raw?.manufacturerId ?? raw?.manufacturer?.id ?? '',
    category: inferProductCategory(product),
    categoryId: raw?.categoryId ?? '',
    unitMeasureId: raw?.unitMeasureId ?? '',
    oemCode: product.oemCode,
    costUsd: product.costUsd,
    marginPercent: product.marginPercent,
    priceUsd: product.priceUsd,
    isActive: product.isActive,
    compatibilityScope: product.compatibilityScope ?? 'specific',
    newAlternateCodes: [],
    newCompatibilities: [],
    newEquivalences: [],
  }
}

export function computePriceFromMargin(
  costUsd: string,
  marginPercent: number,
): string {
  const cost = Number(costUsd)
  if (!Number.isFinite(cost) || cost < 0) {
    return '0.00'
  }
  return (Math.round(cost * (1 + marginPercent / 100) * 100) / 100).toFixed(2)
}

export function computeMarginFromPrice(
  costUsd: string,
  priceUsd: string,
): number {
  const cost = Number(costUsd)
  const price = Number(priceUsd)
  if (!Number.isFinite(cost) || cost <= 0 || !Number.isFinite(price)) {
    return 0
  }
  return Number((((price - cost) / cost) * 100).toFixed(2))
}

export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const
export type CatalogPageSize = (typeof PAGE_SIZE_OPTIONS)[number]
export const CURRENT_MAX_VEHICLE_YEAR = new Date().getFullYear() + 1

export type StockStatusFilter =
  | 'ALL'
  | 'IN_STOCK'
  | 'OUT_OF_STOCK'
  | 'ACTIVE'
  | 'INACTIVE'

export const COMPATIBILITY_FILTER_LABELS: Record<CompatibilityScope, string> = {
  specific: 'Específicas',
  universal: 'Universales',
  pending: 'Pendientes',
}

export const COMPATIBILITY_LABEL_TO_VALUE: Record<string, CompatibilityScope> =
  {
    Específicas: 'specific',
    Universales: 'universal',
    Pendientes: 'pending',
  }

export const COMPATIBILITY_OPTIONS = [
  'Específicas',
  'Universales',
  'Pendientes',
]

export const STOCK_STATUS_FILTER_LABELS: Record<
  Exclude<StockStatusFilter, 'ALL'>,
  string
> = {
  IN_STOCK: 'Con existencias',
  OUT_OF_STOCK: 'Sin existencias',
  ACTIVE: 'Activos',
  INACTIVE: 'Inactivos',
}

export const STOCK_STATUS_LABEL_TO_VALUE: Record<
  string,
  Exclude<StockStatusFilter, 'ALL'>
> = {
  'Con existencias': 'IN_STOCK',
  'Sin existencias': 'OUT_OF_STOCK',
  Activos: 'ACTIVE',
  Inactivos: 'INACTIVE',
}

export const STOCK_STATUS_OPTIONS = [
  'Con existencias',
  'Sin existencias',
  'Activos',
  'Inactivos',
]

export function sanitizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

export function hasAlphabeticChars(value: string): boolean {
  return /\p{L}/u.test(value)
}

export function formatAuditDate(iso?: string | null): string {
  if (!iso) {
    return 'Fecha no disponible'
  }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }
  return new Intl.DateTimeFormat('es-VE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
