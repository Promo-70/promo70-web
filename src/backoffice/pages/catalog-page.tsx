import {
  ChevronDown,
  Eye,
  GitCompare,
  Layers,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  getBackendProduct,
  type BackendCar,
  type BackendEngine,
  type BackendProduct,
  type BackendProductCategory,
  type BackendTechnicalSource,
  type BackendUnitMeasure,
} from '../../common/api/domains/catalog-api'
import { toHomologatedAppError } from '../../common/api/graphql-client'
import { HomologatedErrorAlert } from '../../common/components/homologated-error-alert'
import type { AppError } from '../../common/types/operational'
import {
  convertUsdToVes,
  formatUsd,
  formatVes,
} from '../../common/utils/currency'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import { SearchableFilterCombobox } from '../components/searchable-filter-combobox'
import type {
  CatalogProduct,
  CompatibilityScope,
  ProductGama,
} from '../types/operations'
import {
  loadCatalogBootstrap,
  mapBackendProductToCatalog,
  saveBackendCatalogProduct,
  updateBackendCompatibility,
  type DraftAlternateCodeInput,
  type DraftCompatibilityInput,
  type DraftEquivalenceInput,
} from '../services/catalog-service'
import {
  extractCategoryOptions,
  inferProductCategory,
  matchesCategoryFilter,
} from '../utils/vehicle-filters'

const EXPLICIT_CATEGORIES = [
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

interface ProductFormState {
  sku: string
  name: string
  brand: string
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

interface KitComponentDraft {
  sku: string
  name: string
  unitCostUsd: string
  qty: number
}

interface KitFormState {
  sku: string
  name: string
  brand: string
  gama: ProductGama
  compatibleVehicles: string
  marginPercent: number
  priceUsd: string
  isActive: boolean
}

function createEmptyFormState(defaults?: {
  categoryId?: string
  categoryName?: string
  unitMeasureId?: string
}): ProductFormState {
  return {
    sku: '',
    name: '',
    brand: '',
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

function createEmptyKitFormState(): KitFormState {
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

function productToFormState(
  product: CatalogProduct,
  raw?: BackendProduct,
): ProductFormState {
  return {
    sku: product.sku,
    name: product.name,
    brand: product.brand,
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

function computePriceFromMargin(costUsd: string, marginPercent: number): string {
  const cost = Number(costUsd)
  if (!Number.isFinite(cost) || cost < 0) {
    return '0.00'
  }
  return (Math.round(cost * (1 + marginPercent / 100) * 100) / 100).toFixed(2)
}

function computeMarginFromPrice(costUsd: string, priceUsd: string): number {
  const cost = Number(costUsd)
  const price = Number(priceUsd)
  if (!Number.isFinite(cost) || cost <= 0 || !Number.isFinite(price)) {
    return 0
  }
  return Number((((price - cost) / cost) * 100).toFixed(2))
}

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const
type CatalogPageSize = (typeof PAGE_SIZE_OPTIONS)[number]
const CURRENT_MAX_VEHICLE_YEAR = new Date().getFullYear() + 1

type StockStatusFilter =
  | 'ALL'
  | 'IN_STOCK'
  | 'OUT_OF_STOCK'
  | 'ACTIVE'
  | 'INACTIVE'

const COMPATIBILITY_FILTER_LABELS: Record<CompatibilityScope, string> = {
  specific: 'Específicas',
  universal: 'Universales',
  pending: 'Pendientes',
}

const COMPATIBILITY_LABEL_TO_VALUE: Record<string, CompatibilityScope> = {
  Específicas: 'specific',
  Universales: 'universal',
  Pendientes: 'pending',
}

const COMPATIBILITY_OPTIONS = ['Específicas', 'Universales', 'Pendientes']

const STOCK_STATUS_FILTER_LABELS: Record<
  Exclude<StockStatusFilter, 'ALL'>,
  string
> = {
  IN_STOCK: 'Con existencias',
  OUT_OF_STOCK: 'Sin existencias',
  ACTIVE: 'Activos',
  INACTIVE: 'Inactivos',
}

const STOCK_STATUS_LABEL_TO_VALUE: Record<
  string,
  Exclude<StockStatusFilter, 'ALL'>
> = {
  'Con existencias': 'IN_STOCK',
  'Sin existencias': 'OUT_OF_STOCK',
  Activos: 'ACTIVE',
  Inactivos: 'INACTIVE',
}

const STOCK_STATUS_OPTIONS = [
  'Con existencias',
  'Sin existencias',
  'Activos',
  'Inactivos',
]

function sanitizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

function hasAlphabeticChars(value: string): boolean {
  return /\p{L}/u.test(value)
}

function formatAuditDate(iso?: string | null): string {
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

/**
 * Pantalla de Catálogo de Repuestos (/admin/catalogo).
 */
export function CatalogPage() {
  const { user, accessToken, bcvRate, currencyMode } = useBackofficeAuth()
  const { products: contextProducts, upsertProduct } = useBackofficeData()

  const [backendProducts, setBackendProducts] = useState<CatalogProduct[] | null>(
    null,
  )
  const [rawProductsMap, setRawProductsMap] = useState<
    Record<string, BackendProduct>
  >({})
  const [backendCategories, setBackendCategories] = useState<
    BackendProductCategory[]
  >([])
  const [backendUnitMeasures, setBackendUnitMeasures] = useState<
    BackendUnitMeasure[]
  >([])
  const [backendTechnicalSources, setBackendTechnicalSources] = useState<
    BackendTechnicalSource[]
  >([])
  const [backendCars, setBackendCars] = useState<BackendCar[]>([])
  const [backendEngines, setBackendEngines] = useState<BackendEngine[]>([])
  const [loadingCatalog, setLoadingCatalog] = useState(true)
  const [pageError, setPageError] = useState<AppError | null>(null)
  const [modalError, setModalError] = useState<AppError | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [isSaving, setIsSaving] = useState(false)

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!(key in prev)) {
        return prev
      }
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const getFieldBorderClass = (key: string, focusColor = '#7A1622') =>
    fieldErrors[key]
      ? 'border-red-500 ring-2 ring-red-500/20 focus:border-red-500'
      : `border-slate-300 focus:border-[${focusColor}]`

  const refreshCatalogFromApi = useCallback(async () => {
    setLoadingCatalog(true)
    setPageError(null)
    try {
      const data = await loadCatalogBootstrap(accessToken)
      const map: Record<string, BackendProduct> = {}
      for (const item of data.rawProducts) {
        map[item.id] = item
      }
      setBackendProducts(data.products)
      setRawProductsMap(map)
      setBackendCategories(data.categories)
      setBackendUnitMeasures(data.unitMeasures)
      setBackendTechnicalSources(data.technicalSources)
      setBackendCars(data.cars)
      setBackendEngines(data.engines)
    } catch (err) {
      setPageError(
        toHomologatedAppError(
          err,
          'No se pudo cargar el catálogo desde el servidor. Mostrando datos locales.',
        ),
      )
    } finally {
      setLoadingCatalog(false)
    }
  }, [accessToken])

  useEffect(() => {
    let cancelled = false
    void loadCatalogBootstrap(accessToken)
      .then((data) => {
        if (cancelled) {
          return
        }
        const map: Record<string, BackendProduct> = {}
        for (const item of data.rawProducts) {
          map[item.id] = item
        }
        setBackendProducts(data.products)
        setRawProductsMap(map)
        setBackendCategories(data.categories)
        setBackendUnitMeasures(data.unitMeasures)
        setBackendTechnicalSources(data.technicalSources)
        setBackendCars(data.cars)
        setBackendEngines(data.engines)
        setPageError(null)
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return
        }
        setPageError(
          toHomologatedAppError(
            err,
            'No se pudo cargar el catálogo desde el servidor. Mostrando datos locales.',
          ),
        )
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingCatalog(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [accessToken])

  const products = backendProducts ?? contextProducts

  const canEdit =
    user?.role === 'GESTOR_CATALOGO' || user?.role === 'ADMIN_SISTEMA'

  const [searchTerm, setSearchTerm] = useState('')
  const [compatibilityFilter, setCompatibilityFilter] = useState<
    'ALL' | CompatibilityScope
  >('ALL')
  const [brandFilter, setBrandFilter] = useState('ALL')
  const [modelFilter, setModelFilter] = useState('ALL')
  const [yearFilter, setYearFilter] = useState('ALL')
  const [engineFilter, setEngineFilter] = useState('ALL')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [specFilter, setSpecFilter] = useState('ALL')
  const [stockStatusFilter, setStockStatusFilter] =
    useState<StockStatusFilter>('ALL')
  const [onlyDeterminant, setOnlyDeterminant] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [searchSuggestionsOpen, setSearchSuggestionsOpen] = useState(false)
  const [showEquivalencesAccordion, setShowEquivalencesAccordion] =
    useState(false)
  const [pageSize, setPageSize] = useState<CatalogPageSize>(50)
  const [currentPage, setCurrentPage] = useState(1)

  const formatEngineFilterLabel = useCallback(
    (eng: { code: string; displacementL: string }) =>
      `${eng.code} · ${eng.displacementL}L`,
    [],
  )

  const carMatchesYear = useCallback(
    (car: BackendCar, yearStr: string) => {
      if (yearStr === 'ALL') {
        return true
      }
      const year = Number(yearStr)
      const maxYear = car.yearTo ?? CURRENT_MAX_VEHICLE_YEAR
      return year >= car.yearFrom && year <= maxYear
    },
    [],
  )

  const brandOptions = useMemo(() => {
    const set = new Set<string>()
    for (const car of backendCars) {
      set.add(car.carModel.carBrand.name)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
  }, [backendCars])

  const modelOptions = useMemo(() => {
    const set = new Set<string>()
    for (const car of backendCars) {
      if (brandFilter === 'ALL' || car.carModel.carBrand.name === brandFilter) {
        set.add(car.carModel.name)
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
  }, [backendCars, brandFilter])

  const yearOptions = useMemo(() => {
    const years = new Set<number>()
    for (const car of backendCars) {
      if (brandFilter !== 'ALL' && car.carModel.carBrand.name !== brandFilter) {
        continue
      }
      if (modelFilter !== 'ALL' && car.carModel.name !== modelFilter) {
        continue
      }
      const end = Math.min(
        car.yearTo ?? CURRENT_MAX_VEHICLE_YEAR,
        CURRENT_MAX_VEHICLE_YEAR,
      )
      for (let y = car.yearFrom; y <= end; y += 1) {
        years.add(y)
      }
    }
    return Array.from(years)
      .sort((a, b) => b - a)
      .map(String)
  }, [backendCars, brandFilter, modelFilter])

  const engineOptions = useMemo(() => {
    if (backendEngines.length > 0) {
      const hasVehicleSelection =
        brandFilter !== 'ALL' || modelFilter !== 'ALL' || yearFilter !== 'ALL'
      if (hasVehicleSelection && backendCars.length > 0) {
        const set = new Set<string>()
        for (const car of backendCars) {
          if (
            (brandFilter === 'ALL' ||
              car.carModel.carBrand.name === brandFilter) &&
            (modelFilter === 'ALL' || car.carModel.name === modelFilter) &&
            carMatchesYear(car, yearFilter)
          ) {
            set.add(formatEngineFilterLabel(car.engine))
          }
        }
        return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
      }
      const set = new Set(backendEngines.map(formatEngineFilterLabel))
      return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
    }
    return []
  }, [
    backendEngines,
    backendCars,
    brandFilter,
    modelFilter,
    yearFilter,
    carMatchesYear,
    formatEngineFilterLabel,
  ])

  const categoryOptions = useMemo(() => {
    if (backendCategories.length > 0) {
      const set = new Set(backendCategories.map((c) => c.name))
      return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
    }
    return extractCategoryOptions(products)
  }, [backendCategories, products])

  const getProductSpecPairs = useCallback(
    (product: CatalogProduct): string[] => {
      const pairs = new Set<string>()
      const raw = rawProductsMap[product.id]
      if (raw) {
        const varName = raw.category.determinantVariableName?.trim()
        for (const comp of raw.productCompatibilities ?? []) {
          const val = comp.determinantVariableValue?.trim()
          if (varName && val) {
            pairs.add(`${varName}: ${val}`)
          } else if (val) {
            pairs.add(val)
          }
        }
      }
      if (product.determinantVariableName && product.determinantVariableValue) {
        pairs.add(
          `${product.determinantVariableName}: ${product.determinantVariableValue}`,
        )
      }
      return Array.from(pairs)
    },
    [rawProductsMap],
  )

  const specOptions = useMemo(() => {
    const set = new Set<string>()
    for (const product of products) {
      for (const pair of getProductSpecPairs(product)) {
        set.add(pair)
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
  }, [products, getProductSpecPairs])

  const activeFilterCount =
    (brandFilter !== 'ALL' ? 1 : 0) +
    (modelFilter !== 'ALL' ? 1 : 0) +
    (yearFilter !== 'ALL' ? 1 : 0) +
    (engineFilter !== 'ALL' ? 1 : 0) +
    (categoryFilter !== 'ALL' ? 1 : 0) +
    (compatibilityFilter !== 'ALL' ? 1 : 0) +
    (specFilter !== 'ALL' ? 1 : 0) +
    (stockStatusFilter !== 'ALL' ? 1 : 0) +
    (onlyDeterminant ? 1 : 0)

  const hasActiveFilters = searchTerm.trim() !== '' || activeFilterCount > 0

  const handleClearAllFilters = () => {
    setSearchTerm('')
    setBrandFilter('ALL')
    setModelFilter('ALL')
    setYearFilter('ALL')
    setEngineFilter('ALL')
    setCategoryFilter('ALL')
    setCompatibilityFilter('ALL')
    setSpecFilter('ALL')
    setStockStatusFilter('ALL')
    setOnlyDeterminant(false)
    setCurrentPage(1)
  }

  const handleBrandChange = (nextBrand: string) => {
    setBrandFilter(nextBrand)
    if (nextBrand !== 'ALL') {
      const validModels = new Set(
        backendCars
          .filter((c) => c.carModel.carBrand.name === nextBrand)
          .map((c) => c.carModel.name),
      )
      if (modelFilter !== 'ALL' && !validModels.has(modelFilter)) {
        setModelFilter('ALL')
      }
    }
    setYearFilter('ALL')
    setEngineFilter('ALL')
    setCurrentPage(1)
  }

  const handleModelChange = (nextModel: string) => {
    setModelFilter(nextModel)
    setYearFilter('ALL')
    setEngineFilter('ALL')
    setCurrentPage(1)
  }

  const handleYearChange = (nextYear: string) => {
    setYearFilter(nextYear)
    setEngineFilter('ALL')
    setCurrentPage(1)
  }

  const [modalOpen, setModalOpen] = useState(false)
  const [detailProduct, setDetailProduct] = useState<CatalogProduct | null>(
    null,
  )
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<ProductFormState>(() =>
    createEmptyFormState(),
  )

  const [editingCompatId, setEditingCompatId] = useState<string | null>(null)
  const [editCompatSourceId, setEditCompatSourceId] = useState('')
  const [editCompatDeterminantValue, setEditCompatDeterminantValue] =
    useState('')
  const [editCompatNotes, setEditCompatNotes] = useState('')
  const [isUpdatingCompat, setIsUpdatingCompat] = useState(false)
  const [compatAuditSummary, setCompatAuditSummary] = useState<{
    user: string
    date: string
    previousValue: string
    nextValue: string
  } | null>(null)

  // Borradores en el modal para vínculos reales (códigos alternos, compatibilidades, equivalencias)
  const [draftAltCode, setDraftAltCode] = useState('')
  const [draftAltSourceId, setDraftAltSourceId] = useState('')

  const [compatBrandId, setCompatBrandId] = useState('')
  const [compatModelId, setCompatModelId] = useState('')
  const [compatCarId, setCompatCarId] = useState('')
  const [compatEngineId, setCompatEngineId] = useState('')
  const [compatSourceId, setCompatSourceId] = useState('')
  const [compatDeterminantValue, setCompatDeterminantValue] = useState('')
  const [compatNotes, setCompatNotes] = useState('')

  const [draftEqProductId, setDraftEqProductId] = useState('')
  const [draftEqSourceId, setDraftEqSourceId] = useState('')
  const [draftEqBidirectional, setDraftEqBidirectional] = useState(true)
  const [draftEqNotes, setDraftEqNotes] = useState('')

  const [kitModalOpen, setKitModalOpen] = useState(false)
  const [kitForm, setKitForm] = useState<KitFormState>(() =>
    createEmptyKitFormState(),
  )
  const [kitItems, setKitItems] = useState<KitComponentDraft[]>([])
  const [kitError, setKitError] = useState<string | null>(null)
  const [auditNotice, setAuditNotice] = useState<string | null>(null)

  const selectedBackendCategory = useMemo(
    () => backendCategories.find((c) => c.id === form.categoryId) ?? null,
    [backendCategories, form.categoryId],
  )

  const compatBrands = useMemo(() => {
    const map = new Map<string, string>()
    for (const car of backendCars) {
      map.set(car.carModel.carBrand.id, car.carModel.carBrand.name)
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }, [backendCars])

  const compatModels = useMemo(() => {
    if (!compatBrandId) return []
    const map = new Map<string, string>()
    for (const car of backendCars) {
      if (car.carModel.carBrand.id === compatBrandId) {
        map.set(car.carModel.id, car.carModel.name)
      }
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }, [backendCars, compatBrandId])

  const compatCarsForSelection = useMemo(() => {
    if (!compatBrandId || !compatModelId) return []
    return backendCars.filter(
      (car) =>
        car.carModel.carBrand.id === compatBrandId &&
        car.carModel.id === compatModelId,
    )
  }, [backendCars, compatBrandId, compatModelId])

  const individualPartOptions = useMemo(
    () =>
      products
        .filter((p) => p.isActive && !p.isKit)
        .map((p) => `${p.sku} — ${p.name} ($${p.costUsd})`),
    [products],
  )

  const accumulatedKitCostUsd = useMemo(
    () =>
      kitItems
        .reduce(
          (sum, item) => sum + (Number(item.unitCostUsd) || 0) * item.qty,
          0,
        )
        .toFixed(2),
    [kitItems],
  )

  const filteredProducts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    return products.filter((product) => {
      const effectiveScope = product.compatibilityScope ?? 'specific'
      if (
        compatibilityFilter !== 'ALL' &&
        effectiveScope !== compatibilityFilter
      ) {
        return false
      }
      const raw = rawProductsMap[product.id]
      if (categoryFilter !== 'ALL') {
        if (raw) {
          if (raw.category.name !== categoryFilter) {
            return false
          }
        } else if (!matchesCategoryFilter(product, categoryFilter)) {
          return false
        }
      }
      const hasVehicleOrEngineFilter =
        brandFilter !== 'ALL' ||
        modelFilter !== 'ALL' ||
        yearFilter !== 'ALL' ||
        engineFilter !== 'ALL'
      if (hasVehicleOrEngineFilter) {
        if (effectiveScope === 'pending') {
          return false
        }
        if (effectiveScope !== 'universal') {
          if (raw) {
            const compats = raw.productCompatibilities ?? []
            const matchesBackendCompat = compats.some((c) => {
              const brandMatch =
                brandFilter === 'ALL' ||
                (c.car != null &&
                  c.car.carModel.carBrand.name === brandFilter)
              const modelMatch =
                modelFilter === 'ALL' ||
                (c.car != null && c.car.carModel.name === modelFilter)
              const yearMatch =
                yearFilter === 'ALL' ||
                (c.car != null && carMatchesYear(c.car, yearFilter))
              const engineTarget = c.car?.engine ?? c.engine
              const engineMatch =
                engineFilter === 'ALL' ||
                (engineTarget != null &&
                  formatEngineFilterLabel(engineTarget) === engineFilter)
              return brandMatch && modelMatch && yearMatch && engineMatch
            })
            if (!matchesBackendCompat) {
              return false
            }
          } else {
            const text = product.compatibleVehicles.toLowerCase()
            if (
              brandFilter !== 'ALL' &&
              !text.includes(brandFilter.toLowerCase())
            ) {
              return false
            }
            if (
              modelFilter !== 'ALL' &&
              !text.includes(modelFilter.toLowerCase())
            ) {
              return false
            }
            if (yearFilter !== 'ALL' && !text.includes(yearFilter)) {
              return false
            }
          }
        }
      }
      if (specFilter !== 'ALL') {
        const pairs = getProductSpecPairs(product)
        if (!pairs.includes(specFilter)) {
          return false
        }
      }
      if (stockStatusFilter !== 'ALL') {
        const qty = raw ? Number(raw.qtyAvailable) : product.stockAvailable
        if (stockStatusFilter === 'IN_STOCK' && qty <= 0) {
          return false
        }
        if (stockStatusFilter === 'OUT_OF_STOCK' && qty > 0) {
          return false
        }
        if (stockStatusFilter === 'ACTIVE' && !product.isActive) {
          return false
        }
        if (stockStatusFilter === 'INACTIVE' && product.isActive) {
          return false
        }
      }
      if (onlyDeterminant && !product.hasDeterminantVariable) {
        return false
      }
      if (!query) {
        return true
      }
      const matchesBase =
        product.sku.toLowerCase().includes(query) ||
        product.name.toLowerCase().includes(query) ||
        product.oemCode.toLowerCase().includes(query) ||
        product.brand.toLowerCase().includes(query) ||
        product.compatibleVehicles.toLowerCase().includes(query) ||
        (product.determinantVariableValue?.toLowerCase().includes(query) ??
          false) ||
        product.equivalences.some(
          (eq) =>
            eq.sku.toLowerCase().includes(query) ||
            eq.brand.toLowerCase().includes(query),
        )
      if (matchesBase) {
        return true
      }
      if (raw) {
        const matchesAlt = (raw.productAlternateCodes ?? []).some(
          (alt) =>
            alt.alternateCode.toLowerCase().includes(query) ||
            (alt.brandReference?.toLowerCase().includes(query) ?? false),
        )
        const matchesCompatSpec = (raw.productCompatibilities ?? []).some(
          (comp) =>
            comp.determinantVariableValue?.toLowerCase().includes(query) ??
            false,
        )
        const matchesEq =
          (raw.productEquivalencesAsProduct ?? []).some(
            (eq) =>
              (eq.equivalentProduct?.internalSku
                .toLowerCase()
                .includes(query) ??
                false) ||
              (eq.equivalentProduct?.name.toLowerCase().includes(query) ??
                false),
          ) ||
          (raw.productEquivalencesAsEquivalentProduct ?? []).some(
            (eq) =>
              (eq.product?.internalSku.toLowerCase().includes(query) ??
                false) ||
              (eq.product?.name.toLowerCase().includes(query) ?? false),
          )
        return matchesAlt || matchesCompatSpec || matchesEq
      }
      return false
    })
  }, [
    products,
    rawProductsMap,
    searchTerm,
    compatibilityFilter,
    categoryFilter,
    brandFilter,
    modelFilter,
    yearFilter,
    engineFilter,
    specFilter,
    stockStatusFilter,
    onlyDeterminant,
    carMatchesYear,
    formatEngineFilterLabel,
    getProductSpecPairs,
  ])

  const totalCatalogCount = filteredProducts.length
  const totalPages = Math.max(1, Math.ceil(totalCatalogCount / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageStartIndex = (safeCurrentPage - 1) * pageSize
  const paginatedProducts = useMemo(
    () => filteredProducts.slice(pageStartIndex, pageStartIndex + pageSize),
    [filteredProducts, pageStartIndex, pageSize],
  )
  const showingFrom = totalCatalogCount === 0 ? 0 : pageStartIndex + 1
  const showingTo = Math.min(pageStartIndex + pageSize, totalCatalogCount)

  const equivalenceProductLookup = useMemo(() => {
    const labelToId = new Map<string, string>()
    const idToLabel = new Map<string, string>()
    const options: string[] = []
    for (const p of products) {
      if (p.id === editingId) {
        continue
      }
      const rawItem = rawProductsMap[p.id]
      const matchesSameCategory = form.categoryId
        ? rawItem
          ? rawItem.categoryId === form.categoryId
          : inferProductCategory(p) === form.category
        : !form.category || inferProductCategory(p) === form.category
      if (!matchesSameCategory) {
        continue
      }
      const label = `${p.sku} — ${p.name} (Original: ${p.oemCode} · ${p.brand})`
      options.push(label)
      labelToId.set(label, p.id)
      idToLabel.set(p.id, label)
    }
    return { options, labelToId, idToLabel }
  }, [products, rawProductsMap, editingId, form.categoryId, form.category])

  const resetDraftLinks = () => {
    setDraftAltCode('')
    setDraftAltSourceId('')
    setCompatBrandId('')
    setCompatModelId('')
    setCompatCarId('')
    setCompatEngineId('')
    setCompatSourceId('')
    setCompatDeterminantValue('')
    setCompatNotes('')
    setDraftEqProductId('')
    setDraftEqSourceId('')
    setDraftEqBidirectional(true)
    setDraftEqNotes('')
  }

  const openCreateModal = () => {
    const defaultCategory = backendCategories[0]
    const defaultUnit = backendUnitMeasures[0]
    setEditingId(null)
    setForm(
      createEmptyFormState({
        categoryId: defaultCategory?.id,
        categoryName: defaultCategory?.name,
        unitMeasureId: defaultUnit?.id,
      }),
    )
    resetDraftLinks()
    setShowEquivalencesAccordion(false)
    setEditingCompatId(null)
    setCompatAuditSummary(null)
    setFieldErrors({})
    setModalError(null)
    setModalOpen(true)
  }

  const openEditModal = async (product: CatalogProduct) => {
    setEditingId(product.id)
    setFieldErrors({})
    setModalError(null)
    setEditingCompatId(null)
    setCompatAuditSummary(null)
    resetDraftLinks()

    let raw = rawProductsMap[product.id]
    try {
      const fresh = await getBackendProduct(product.id, accessToken)
      if (fresh) {
        raw = fresh
        setRawProductsMap((prev) => ({ ...prev, [fresh.id]: fresh }))
      }
    } catch {
      // Si falla la recarga puntual, usa el registro en caché.
    }

    const mappedProduct = raw ? mapBackendProductToCatalog(raw) : product
    setForm(productToFormState(mappedProduct, raw))
    const hasExistingEq =
      (raw?.productEquivalencesAsProduct?.length ?? 0) > 0 ||
      (raw?.productEquivalencesAsEquivalentProduct?.length ?? 0) > 0 ||
      mappedProduct.equivalences.length > 0
    setShowEquivalencesAccordion(hasExistingEq)
    setModalOpen(true)
  }

  const openDetailModal = async (product: CatalogProduct) => {
    setDetailProduct(product)
    try {
      const fresh = await getBackendProduct(product.id, accessToken)
      if (fresh) {
        setRawProductsMap((prev) => ({ ...prev, [fresh.id]: fresh }))
        setDetailProduct(mapBackendProductToCatalog(fresh))
      }
    } catch {
      // Mantiene el detalle en caché si falla la recarga puntual.
    }
  }

  const startEditCompatibility = (comp: {
    id: string
    technicalSourceId: string
    determinantVariableValue: string | null
    notes: string | null
  }) => {
    setModalError(null)
    setEditingCompatId(comp.id)
    setEditCompatSourceId(comp.technicalSourceId)
    setEditCompatDeterminantValue(comp.determinantVariableValue ?? '')
    setEditCompatNotes(comp.notes ?? '')
  }

  const handleSaveCompatibilityEdit = async (comp: {
    id: string
    technicalSourceId: string
    determinantVariableValue: string | null
    technicalSource?: { id: string; title: string; sourceType: string } | null
  }) => {
    if (!editingId) {
      return
    }
    if (!editCompatSourceId) {
      setModalError({
        code: 'VAL-001',
        title: 'Fuente técnica obligatoria',
        message:
          'Debes seleccionar una fuente técnica activa para actualizar la compatibilidad.',
        severity: 'warning',
      })
      return
    }
    if (
      selectedBackendCategory?.determinantVariableName &&
      !editCompatDeterminantValue.trim()
    ) {
      setModalError({
        code: 'VAL-001',
        title: 'Variable determinante obligatoria',
        message: `La categoría ${selectedBackendCategory.name} exige indicar "${selectedBackendCategory.determinantVariableName}".`,
        severity: 'warning',
      })
      return
    }

    const prevSourceTitle =
      comp.technicalSource?.title ?? `#${comp.technicalSourceId}`
    const prevValue = `${comp.determinantVariableValue || 'Sin variable'} (Fuente: ${prevSourceTitle})`
    const nextSourceTitle =
      backendTechnicalSources.find((s) => s.id === editCompatSourceId)?.title ??
      `#${editCompatSourceId}`
    const nextValue = `${editCompatDeterminantValue.trim() || 'Sin variable'} (Fuente: ${nextSourceTitle})`

    setIsUpdatingCompat(true)
    setModalError(null)
    try {
      const result = await updateBackendCompatibility(
        {
          productId: editingId,
          compatibilityId: comp.id,
          technicalSourceId: editCompatSourceId,
          determinantVariableValue: editCompatDeterminantValue,
          notes: editCompatNotes,
        },
        accessToken,
      )
      setRawProductsMap((prev) => ({ ...prev, [result.raw.id]: result.raw }))
      setBackendProducts((prev) =>
        (prev ?? []).map((p) => (p.id === result.mapped.id ? result.mapped : p)),
      )
      upsertProduct(result.mapped, true)

      const updatedComp = result.raw.productCompatibilities?.find(
        (c) => c.id === comp.id,
      )
      setCompatAuditSummary({
        user:
          updatedComp?.verifiedByUser?.fullName ||
          updatedComp?.verifiedByUser?.email ||
          user?.email ||
          'Operador',
        date: formatAuditDate(
          updatedComp?.createdAt ?? new Date().toISOString(),
        ),
        previousValue: prevValue,
        nextValue,
      })
      setEditingCompatId(null)
    } catch (err) {
      setModalError(
        toHomologatedAppError(
          err,
          'No se pudo actualizar la compatibilidad en el servidor.',
        ),
      )
    } finally {
      setIsUpdatingCompat(false)
    }
  }

  const openEditKitModal = (product: CatalogProduct) => {
    setEditingId(product.id)
    setKitForm({
      sku: product.sku,
      name: product.name,
      brand: product.brand,
      gama: product.gama,
      compatibleVehicles: product.compatibleVehicles,
      marginPercent: product.marginPercent,
      priceUsd: product.priceUsd,
      isActive: product.isActive,
    })
    const parsedItems: KitComponentDraft[] = product.kitComponents.map(
      (entry) => {
        const match = /^(.+?)\s+x(\d+)$/i.exec(entry.trim())
        const sku = (match ? match[1] : entry).trim().toUpperCase()
        const qty = match ? Math.max(1, Number(match[2]) || 1) : 1
        const found = products.find((p) => p.sku.toUpperCase() === sku)
        return {
          sku,
          name: found?.name ?? 'Componente de catálogo',
          unitCostUsd: found?.costUsd ?? '0.00',
          qty,
        }
      },
    )
    setKitItems(parsedItems)
    setKitError(null)
    setKitModalOpen(true)
  }

  const syncKitPriceWithItems = (
    nextItems: KitComponentDraft[],
    marginPercent: number,
  ) => {
    const nextCost = nextItems
      .reduce(
        (sum, item) => sum + (Number(item.unitCostUsd) || 0) * item.qty,
        0,
      )
      .toFixed(2)
    setKitForm((prev) => ({
      ...prev,
      priceUsd: computePriceFromMargin(nextCost, marginPercent),
    }))
  }

  const handleAddKitComponent = (selectedOption: string) => {
    if (selectedOption === 'ALL') {
      return
    }
    const sku = selectedOption.split('—')[0]?.trim().toUpperCase()
    const found = products.find((p) => p.sku.toUpperCase() === sku)
    if (!found) {
      return
    }
    setKitError(null)
    const nextItems = kitItems.some((item) => item.sku === found.sku)
      ? kitItems.map((item) =>
          item.sku === found.sku ? { ...item, qty: item.qty + 1 } : item,
        )
      : [
          ...kitItems,
          {
            sku: found.sku,
            name: found.name,
            unitCostUsd: found.costUsd,
            qty: 1,
          },
        ]
    setKitItems(nextItems)
    syncKitPriceWithItems(nextItems, kitForm.marginPercent)
  }

  const handleUpdateKitComponentQty = (sku: string, delta: number) => {
    const nextItems = kitItems
      .map((item) =>
        item.sku === sku ? { ...item, qty: item.qty + delta } : item,
      )
      .filter((item) => item.qty > 0)
    setKitItems(nextItems)
    syncKitPriceWithItems(nextItems, kitForm.marginPercent)
  }

  const handleRemoveKitComponent = (sku: string) => {
    const nextItems = kitItems.filter((item) => item.sku !== sku)
    setKitItems(nextItems)
    syncKitPriceWithItems(nextItems, kitForm.marginPercent)
  }

  const handleSaveKit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canEdit || !kitForm.sku.trim() || !kitForm.name.trim()) {
      setKitError('Completa el código SKU y el nombre del kit.')
      return
    }
    if (kitItems.length === 0) {
      setKitError(
        'Agrega al menos un repuesto componente para conformar el kit.',
      )
      return
    }

    const serializedComponents = kitItems.map((item) =>
      item.qty > 1 ? `${item.sku} x${item.qty}` : item.sku,
    )
    const nextKit: CatalogProduct = {
      id: editingId ?? generateUuidV7(),
      sku: kitForm.sku.trim().toUpperCase(),
      name: kitForm.name.trim(),
      brand: kitForm.brand.trim() || 'Multimarca',
      gama: kitForm.gama,
      oemCode: 'KIT',
      costUsd: accumulatedKitCostUsd,
      marginPercent: kitForm.marginPercent,
      priceUsd: Number(kitForm.priceUsd || 0).toFixed(2),
      isActive: kitForm.isActive,
      isKit: true,
      kitComponents: serializedComponents,
      hasDeterminantVariable: false,
      equivalences: [],
      warehouseLocation: 'Almacén A · Pasillo 01 · Estante A · Nivel 1',
      stockAvailable: 5,
      compatibleVehicles:
        kitForm.compatibleVehicles.trim() || 'Por asignar en catálogo',
    }

    upsertProduct(nextKit, Boolean(editingId))
    setAuditNotice(
      editingId
        ? `Kit ${nextKit.sku} actualizado correctamente (${kitItems.length} componentes).`
        : `Nuevo Kit ${nextKit.sku} creado con ${kitItems.length} componentes.`,
    )
    setKitModalOpen(false)
  }

  const handleAddAlternateCode = () => {
    setModalError(null)
    const normalizedAlt = sanitizeText(draftAltCode).toUpperCase()
    const cleanOem = sanitizeText(form.oemCode)
      .toUpperCase()
      .replace(/[\s-]+/g, '')
    const cleanAlt = normalizedAlt.replace(/[\s-]+/g, '')
    const nextErrors: Record<string, string> = {}

    if (!normalizedAlt) {
      nextErrors.altCode = 'Ingresa el código alterno.'
    } else if (cleanOem && cleanAlt === cleanOem) {
      nextErrors.altCode =
        'El código alterno debe diferir del código original (OEM).'
    }
    if (!draftAltSourceId) {
      nextErrors.altSourceId = 'Selecciona una fuente técnica.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...nextErrors }))
      setModalError({
        code: 'VAL-001',
        title: 'Datos incompletos o inválidos',
        message: Object.values(nextErrors)[0],
        severity: 'warning',
      })
      return
    }

    setForm((prev) => ({
      ...prev,
      newAlternateCodes: [
        ...prev.newAlternateCodes,
        {
          alternateCode: normalizedAlt,
          brandReference: '',
          technicalSourceId: draftAltSourceId,
        },
      ],
    }))
    setDraftAltCode('')
    setDraftAltSourceId('')
  }

  const handleRemoveDraftAlternateCode = (index: number) => {
    setForm((prev) => ({
      ...prev,
      newAlternateCodes: prev.newAlternateCodes.filter(
        (_, idx) => idx !== index,
      ),
    }))
  }

  const handleAddCompatibility = () => {
    setModalError(null)
    const nextErrors: Record<string, string> = {}

    if (!compatBrandId) {
      nextErrors.compatBrandId = 'Selecciona una marca.'
    }
    if (!compatModelId) {
      nextErrors.compatModelId = 'Selecciona un modelo.'
    }

    const resolvedCarId =
      compatCarId ||
      (!compatEngineId ? (compatCarsForSelection[0]?.id ?? '') : '')

    if (!resolvedCarId && !compatEngineId && compatBrandId && compatModelId) {
      nextErrors.compatTarget =
        'No hay años registrados para ese modelo; selecciona una motorización.'
    }
    if (!compatSourceId) {
      nextErrors.compatSourceId =
        'Selecciona una fuente técnica documentada.'
    }
    if (
      selectedBackendCategory?.determinantVariableName &&
      !sanitizeText(compatDeterminantValue)
    ) {
      nextErrors.compatDeterminantValue = `Indica "${selectedBackendCategory.determinantVariableName}".`
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...nextErrors }))
      setModalError({
        code: 'VAL-001',
        title: 'Datos incompletos para la compatibilidad',
        message: Object.values(nextErrors)[0],
        severity: 'warning',
      })
      return
    }

    setForm((prev) => ({
      ...prev,
      newCompatibilities: [
        ...prev.newCompatibilities,
        {
          carId: resolvedCarId,
          engineId: resolvedCarId ? '' : compatEngineId,
          technicalSourceId: compatSourceId,
          determinantVariableValue: sanitizeText(compatDeterminantValue),
          notes: sanitizeText(compatNotes),
        },
      ],
    }))
    setCompatCarId('')
    setCompatEngineId('')
    setCompatSourceId('')
    setCompatDeterminantValue('')
    setCompatNotes('')
  }

  const handleRemoveDraftCompatibility = (index: number) => {
    setForm((prev) => ({
      ...prev,
      newCompatibilities: prev.newCompatibilities.filter(
        (_, idx) => idx !== index,
      ),
    }))
  }

  const handleAddRealEquivalence = () => {
    setModalError(null)
    const nextErrors: Record<string, string> = {}

    if (!draftEqProductId) {
      nextErrors.eqProductId =
        'Busca y selecciona un producto equivalente del catálogo.'
    }
    if (!draftEqSourceId) {
      nextErrors.eqSourceId = 'Selecciona una fuente técnica activa.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...nextErrors }))
      setModalError({
        code: 'VAL-001',
        title: 'Datos incompletos para la equivalencia',
        message: Object.values(nextErrors)[0],
        severity: 'warning',
      })
      return
    }

    setForm((prev) => ({
      ...prev,
      newEquivalences: [
        ...prev.newEquivalences,
        {
          equivalentProductId: draftEqProductId,
          technicalSourceId: draftEqSourceId,
          isBidirectional: draftEqBidirectional,
          notes: sanitizeText(draftEqNotes),
        },
      ],
    }))
    setDraftEqProductId('')
    setDraftEqSourceId('')
    setDraftEqNotes('')
  }

  const handleRemoveDraftEquivalence = (index: number) => {
    setForm((prev) => ({
      ...prev,
      newEquivalences: prev.newEquivalences.filter((_, idx) => idx !== index),
    }))
  }

  const handleSaveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canEdit) {
      return
    }

    const cleanSku = sanitizeText(form.sku).toUpperCase()
    const cleanOem = sanitizeText(form.oemCode).toUpperCase()
    const cleanName = sanitizeText(form.name)
    const cleanBrand = sanitizeText(form.brand)
    const costNum = Number(form.costUsd)
    const priceNum = Number(form.priceUsd)

    const nextErrors: Record<string, string> = {}
    if (!cleanSku) {
      nextErrors.sku = 'Ingresa el código interno del repuesto.'
    }
    if (!cleanOem) {
      nextErrors.oemCode = 'Ingresa el código original (OEM).'
    }
    if (!cleanName) {
      nextErrors.name = 'Ingresa la descripción estandarizada.'
    } else if (!hasAlphabeticChars(cleanName)) {
      nextErrors.name =
        'La descripción debe incluir letras (no solo números o símbolos).'
    }
    if (!cleanBrand) {
      nextErrors.brand = 'Ingresa la marca fabricante.'
    } else if (!hasAlphabeticChars(cleanBrand)) {
      nextErrors.brand =
        'La marca fabricante debe incluir letras (no solo números o símbolos).'
    }
    if (backendCategories.length > 0 && !form.categoryId) {
      nextErrors.categoryId = 'Selecciona una categoría.'
    }
    if (backendUnitMeasures.length > 0 && !form.unitMeasureId) {
      nextErrors.unitMeasureId = 'Selecciona una unidad de medida.'
    }
    if (
      form.costUsd.trim() === '' ||
      !Number.isFinite(costNum) ||
      costNum < 0
    ) {
      nextErrors.costUsd = 'Ingresa un costo válido mayor o igual a 0.'
    }
    if (
      form.priceUsd.trim() === '' ||
      !Number.isFinite(priceNum) ||
      priceNum <= 0
    ) {
      nextErrors.priceUsd = 'Ingresa un precio de venta mayor a 0.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setModalError({
        code: 'VAL-001',
        title: 'Revisa los campos obligatorios',
        message:
          'Completa o corrige los campos marcados en rojo antes de guardar el repuesto.',
        severity: 'warning',
      })
      return
    }

    setFieldErrors({})
    setModalError(null)
    setIsSaving(true)

    try {
      const result = await saveBackendCatalogProduct(
        {
          editingProductId: editingId,
          categoryId: form.categoryId || backendCategories[0]?.id || '',
          unitMeasureId:
            form.unitMeasureId || backendUnitMeasures[0]?.id || '',
          oemCode: cleanOem,
          internalSku: cleanSku,
          name: cleanName,
          manufacturerBrand: cleanBrand,
          costUsd: costNum.toFixed(2),
          priceUsd: priceNum.toFixed(2),
          isActive: form.isActive,
          compatibilityScope: 'specific',
          newAlternateCodes: form.newAlternateCodes,
          newCompatibilities: form.newCompatibilities,
          newEquivalences: form.newEquivalences,
        },
        accessToken,
      )

      setRawProductsMap((prev) => ({
        ...prev,
        [result.raw.id]: result.raw,
      }))
      setBackendProducts((prev) => {
        const list = prev ?? []
        const exists = list.some((p) => p.id === result.mapped.id)
        return exists
          ? list.map((p) => (p.id === result.mapped.id ? result.mapped : p))
          : [result.mapped, ...list]
      })
      upsertProduct(result.mapped, Boolean(editingId))
      resetDraftLinks()
      setAuditNotice(
        editingId
          ? `Cambios guardados en la API para ${result.mapped.sku} (${user?.email ?? 'sistema'}).`
          : `Nuevo repuesto ${result.mapped.sku} creado en la API correctamente.`,
      )
      setModalOpen(false)
    } catch (err) {
      setModalError(
        toHomologatedAppError(
          err,
          'No se pudo guardar el repuesto en el servidor.',
        ),
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Catálogo de Repuestos
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Gestión de precios, márgenes, especificaciones técnicas y
            equivalencias cruzadas.
          </p>
        </div>

        {canEdit ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B]"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo Repuesto</span>
            </button>
          </div>
        ) : (
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
            Modo solo lectura (RBAC)
          </span>
        )}
      </div>

      {pageError && (
        <HomologatedErrorAlert
          error={{ ...pageError, actionLabel: 'Reintentar' }}
          onAction={() => void refreshCatalogFromApi()}
          onDismiss={() => setPageError(null)}
        />
      )}

      {loadingCatalog && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-600">
          Sincronizando catálogo con el servidor GraphQL...
        </div>
      )}

      {auditNotice && (
        <div className="flex items-center justify-between rounded-xl border border-[#0D9488]/30 bg-[#0D9488]/10 px-4 py-2.5 text-xs font-medium text-[#0D9488]">
          <span>{auditNotice}</span>
          <button
            type="button"
            onClick={() => setAuditNotice(null)}
            aria-label="Cerrar notificación"
            className="rounded p-0.5 hover:bg-[#0D9488]/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Barra de búsqueda unificada estilo Odoo con chips y botón Filtros */}
      <div className="relative rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex min-w-[260px] flex-1 flex-wrap items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 focus-within:border-[#7A1622] focus-within:ring-2 focus-within:ring-[#7A1622]/15">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />

            {brandFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#7A1622]/10 px-2 py-0.5 text-[11px] font-semibold text-[#7A1622]">
                <span>Marca: {brandFilter}</span>
                <button
                  type="button"
                  onClick={() => handleBrandChange('ALL')}
                  aria-label="Quitar filtro de marca"
                  className="hover:text-[#61111B]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {modelFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#7A1622]/10 px-2 py-0.5 text-[11px] font-semibold text-[#7A1622]">
                <span>Modelo: {modelFilter}</span>
                <button
                  type="button"
                  onClick={() => handleModelChange('ALL')}
                  aria-label="Quitar filtro de modelo"
                  className="hover:text-[#61111B]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {yearFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#7A1622]/10 px-2 py-0.5 text-[11px] font-semibold text-[#7A1622]">
                <span>Año: {yearFilter}</span>
                <button
                  type="button"
                  onClick={() => handleYearChange('ALL')}
                  aria-label="Quitar filtro de año"
                  className="hover:text-[#61111B]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {engineFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#0D9488]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0D9488]">
                <span>Motor: {engineFilter}</span>
                <button
                  type="button"
                  onClick={() => {
                    setEngineFilter('ALL')
                    setCurrentPage(1)
                  }}
                  aria-label="Quitar filtro de motorización"
                  className="hover:text-[#0B7D72]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {categoryFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#0D9488]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0D9488]">
                <span>Categoría: {categoryFilter}</span>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('ALL')
                    setCurrentPage(1)
                  }}
                  aria-label="Quitar filtro de categoría"
                  className="hover:text-[#0B7D72]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {specFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                <span>{specFilter}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSpecFilter('ALL')
                    setCurrentPage(1)
                  }}
                  aria-label="Quitar filtro de especificación"
                  className="hover:text-slate-900"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {compatibilityFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                <span>
                  Compatibilidad:{' '}
                  {COMPATIBILITY_FILTER_LABELS[compatibilityFilter]}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCompatibilityFilter('ALL')
                    setCurrentPage(1)
                  }}
                  aria-label="Quitar filtro de compatibilidad"
                  className="hover:text-slate-900"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {stockStatusFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                <span>{STOCK_STATUS_FILTER_LABELS[stockStatusFilter]}</span>
                <button
                  type="button"
                  onClick={() => {
                    setStockStatusFilter('ALL')
                    setCurrentPage(1)
                  }}
                  aria-label="Quitar filtro de disponibilidad"
                  className="hover:text-slate-900"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {onlyDeterminant && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                <span>Con especificación técnica</span>
                <button
                  type="button"
                  onClick={() => {
                    setOnlyDeterminant(false)
                    setCurrentPage(1)
                  }}
                  aria-label="Quitar filtro de especificación técnica"
                  className="hover:text-slate-900"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            <input
              type="search"
              value={searchTerm}
              onFocus={() => setSearchSuggestionsOpen(true)}
              onBlur={() => {
                window.setTimeout(() => setSearchSuggestionsOpen(false), 150)
              }}
              onChange={(event) => {
                setSearchTerm(event.target.value)
                setSearchSuggestionsOpen(true)
                setCurrentPage(1)
              }}
              placeholder="Buscar por código, OEM, repuesto, marca o usar filtros..."
              className="min-w-[180px] flex-1 bg-transparent py-0.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />

            {searchSuggestionsOpen && searchTerm.trim() !== '' && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-xl border border-slate-200 bg-white p-1.5 text-xs shadow-lg">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    setSearchSuggestionsOpen(false)
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                >
                  <span>
                    Buscar por Código/OEM o descripción:{' '}
                    <strong className="text-[#7A1622]">
                      &ldquo;{searchTerm.trim()}&rdquo;
                    </strong>
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400">
                    Enter
                  </span>
                </button>

                {brandOptions
                  .filter((b) =>
                    b.toLowerCase().includes(searchTerm.trim().toLowerCase()),
                  )
                  .slice(0, 3)
                  .map((b) => (
                    <button
                      key={`sug-brand-${b}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        handleBrandChange(b)
                        setSearchTerm('')
                        setSearchSuggestionsOpen(false)
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-slate-700 hover:bg-[#7A1622]/5"
                    >
                      <span>
                        Filtrar por <strong>Marca</strong>: {b}
                      </span>
                    </button>
                  ))}

                {modelOptions
                  .filter((m) =>
                    m.toLowerCase().includes(searchTerm.trim().toLowerCase()),
                  )
                  .slice(0, 3)
                  .map((m) => (
                    <button
                      key={`sug-model-${m}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        handleModelChange(m)
                        setSearchTerm('')
                        setSearchSuggestionsOpen(false)
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-slate-700 hover:bg-[#7A1622]/5"
                    >
                      <span>
                        Filtrar por <strong>Modelo</strong>: {m}
                      </span>
                    </button>
                  ))}

                {categoryOptions
                  .filter((c) =>
                    c.toLowerCase().includes(searchTerm.trim().toLowerCase()),
                  )
                  .slice(0, 3)
                  .map((c) => (
                    <button
                      key={`sug-cat-${c}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        setCategoryFilter(c)
                        setSearchTerm('')
                        setSearchSuggestionsOpen(false)
                        setCurrentPage(1)
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-slate-700 hover:bg-[#0D9488]/10"
                    >
                      <span>
                        Filtrar por <strong>Categoría</strong>: {c}
                      </span>
                    </button>
                  ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFiltersOpen((prev) => !prev)}
              aria-expanded={filtersOpen}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                filtersOpen || activeFilterCount > 0
                  ? 'border-[#7A1622] bg-[#7A1622]/5 text-[#7A1622]'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filtros</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-[#7A1622] px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${filtersOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#7A1622] hover:text-[#7A1622]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Limpiar todo</span>
              </button>
            )}
          </div>
        </div>

        {filtersOpen && (
          <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <SearchableFilterCombobox
                options={brandOptions}
                value={brandFilter}
                allLabel="Todas las marcas"
                placeholder="Buscar marca..."
                ariaLabel="Filtrar por marca"
                onChange={handleBrandChange}
              />

              <SearchableFilterCombobox
                options={modelOptions}
                value={modelFilter}
                allLabel="Todos los modelos"
                placeholder="Buscar modelo..."
                ariaLabel="Filtrar por modelo"
                onChange={handleModelChange}
              />

              <SearchableFilterCombobox
                options={yearOptions}
                value={yearFilter}
                allLabel="Todos los años"
                placeholder="Buscar año..."
                ariaLabel="Filtrar por año"
                onChange={handleYearChange}
              />

              <SearchableFilterCombobox
                options={engineOptions}
                value={engineFilter}
                allLabel="Todas las motorizaciones"
                placeholder="Buscar motor..."
                ariaLabel="Filtrar por motorización"
                onChange={(nextEngine) => {
                  setEngineFilter(nextEngine)
                  setCurrentPage(1)
                }}
              />

              <SearchableFilterCombobox
                options={categoryOptions}
                value={categoryFilter}
                allLabel="Todas las categorías"
                placeholder="Buscar categoría..."
                ariaLabel="Filtrar por categoría"
                onChange={(nextCat) => {
                  setCategoryFilter(nextCat)
                  setCurrentPage(1)
                }}
              />

              <SearchableFilterCombobox
                options={specOptions}
                value={specFilter}
                allLabel="Posición / Especificación"
                placeholder="Buscar especificación / posición..."
                ariaLabel="Filtrar por especificación o posición"
                onChange={(nextSpec) => {
                  setSpecFilter(nextSpec)
                  setCurrentPage(1)
                }}
              />

              <SearchableFilterCombobox
                options={COMPATIBILITY_OPTIONS}
                value={
                  compatibilityFilter === 'ALL'
                    ? 'ALL'
                    : COMPATIBILITY_FILTER_LABELS[compatibilityFilter]
                }
                allLabel="Todas las compatibilidades"
                placeholder="Buscar compatibilidad..."
                ariaLabel="Filtrar por estado de compatibilidad"
                onChange={(nextLabel) => {
                  setCompatibilityFilter(
                    nextLabel === 'ALL'
                      ? 'ALL'
                      : (COMPATIBILITY_LABEL_TO_VALUE[nextLabel] ?? 'ALL'),
                  )
                  setCurrentPage(1)
                }}
              />

              <SearchableFilterCombobox
                options={STOCK_STATUS_OPTIONS}
                value={
                  stockStatusFilter === 'ALL'
                    ? 'ALL'
                    : STOCK_STATUS_FILTER_LABELS[stockStatusFilter]
                }
                allLabel="Disponibilidad: Todos"
                placeholder="Buscar existencias o estado..."
                ariaLabel="Filtrar por existencias o estado"
                onChange={(nextLabel) => {
                  setStockStatusFilter(
                    nextLabel === 'ALL'
                      ? 'ALL'
                      : (STOCK_STATUS_LABEL_TO_VALUE[nextLabel] ?? 'ALL'),
                  )
                  setCurrentPage(1)
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={onlyDeterminant}
                  onChange={(event) => {
                    setOnlyDeterminant(event.target.checked)
                    setCurrentPage(1)
                  }}
                  className="rounded border-slate-300 text-[#7A1622] focus:ring-[#7A1622]"
                />
                <span>Solo con especificación técnica</span>
              </label>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearAllFilters}
                  className="text-xs font-semibold text-[#7A1622] hover:underline"
                >
                  Limpiar todo
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Tabla de catálogo */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="max-h-[520px] overflow-x-auto overflow-y-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50">
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-3 sm:px-4">Código / Original</th>
                <th className="px-3 py-3 sm:px-4">Repuesto</th>
                <th className="hidden px-4 py-3 md:table-cell">Categoría</th>
                <th className="hidden px-4 py-3 text-right md:table-cell">
                  Existencias
                </th>
                <th className="hidden px-4 py-3 text-right md:table-cell">
                  Costo / Margen
                </th>
                <th className="px-3 py-3 text-right sm:px-4">Precio Venta</th>
                <th className="px-3 py-3 text-right sm:px-4">
                  Estado / Acción
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {paginatedProducts.map((product) => {
                const raw = rawProductsMap[product.id]
                const qtyAvailable = raw
                  ? Number(raw.qtyAvailable)
                  : product.stockAvailable
                const unitCode = raw?.unitMeasure?.code ?? 'UND'
                const altCodesCount = raw?.productAlternateCodes?.length ?? 0
                const priceVes = convertUsdToVes(
                  product.priceUsd,
                  bcvRate.rate,
                )
                const eqTooltip = product.equivalences
                  .map((eq) => `${eq.sku} (${eq.brand} · ${eq.type})`)
                  .join(', ')

                return (
                  <tr
                    key={product.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-4 py-3 align-top">
                      <p className="font-mono font-bold text-slate-900">
                        {product.sku}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Original: {product.oemCode}
                      </p>
                    </td>
                    <td className="max-w-md px-4 py-3 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-semibold text-slate-900">
                          {product.name}
                        </p>
                        {product.isKit && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#0D9488]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#0D9488]">
                            <Layers className="h-3 w-3" />
                            Kit ({product.kitComponents.length})
                          </span>
                        )}
                        {product.compatibilityScope === 'universal' && (
                          <span className="inline-flex items-center rounded bg-[#0D9488]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#0D9488]">
                            Universal Verificado
                          </span>
                        )}
                        {product.compatibilityScope === 'pending' && (
                          <span className="inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                            Pendiente de verificación
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {product.brand} · {inferProductCategory(product)} ·{' '}
                        {product.compatibleVehicles}
                      </p>
                      {product.technicalSource && (
                        <p
                          title={
                            product.verifiedBy
                              ? `Verificado por: ${product.verifiedBy}`
                              : product.technicalSource
                          }
                          className="mt-0.5 text-[11px] font-medium text-[#0D9488]"
                        >
                          Fuente técnica: {product.technicalSource}
                        </p>
                      )}

                      <p className="mt-1 text-[11px] text-slate-600 tabular-nums md:hidden">
                        {inferProductCategory(product)} ·{' '}
                        {qtyAvailable <= 0
                          ? 'Sin stock'
                          : `${qtyAvailable} ${unitCode}`}{' '}
                        · Costo {formatUsd(product.costUsd)} (+
                        {product.marginPercent}%)
                      </p>

                      {(product.hasDeterminantVariable ||
                        product.equivalences.length > 0 ||
                        altCodesCount > 0) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {product.hasDeterminantVariable &&
                            product.determinantVariableValue && (
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                                {product.determinantVariableName}:{' '}
                                {product.determinantVariableValue}
                              </span>
                            )}
                          {altCodesCount > 0 && (
                            <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                              {altCodesCount}{' '}
                              {altCodesCount === 1
                                ? 'cód. alterno'
                                : 'códs. alternos'}
                            </span>
                          )}
                          {product.equivalences.length > 0 && (
                            <span
                              title={eqTooltip}
                              className="inline-flex cursor-help items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                            >
                              <GitCompare className="h-3 w-3 text-[#0D9488]" />
                              {product.equivalences.length}{' '}
                              {product.equivalences.length === 1
                                ? 'equivalencia'
                                : 'equivalencias'}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="hidden px-4 py-3 align-top md:table-cell">
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
                        {inferProductCategory(product)}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3 text-right align-top tabular-nums md:table-cell">
                      {qtyAvailable <= 0 ? (
                        <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          Sin stock (0 {unitCode})
                        </span>
                      ) : (
                        <span className="font-semibold text-slate-800">
                          {qtyAvailable} {unitCode}
                        </span>
                      )}
                    </td>
                    <td className="hidden px-4 py-3 text-right align-top tabular-nums md:table-cell">
                      <p className="font-medium text-slate-800">
                        {formatUsd(product.costUsd)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        +{product.marginPercent}%
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right align-top tabular-nums">
                      {(currencyMode === 'USD' || currencyMode === 'DUAL') && (
                        <p className="font-bold text-slate-900">
                          {formatUsd(product.priceUsd)}
                        </p>
                      )}
                      {(currencyMode === 'VES' || currencyMode === 'DUAL') && (
                        <p className="text-[11px] font-semibold text-[#0D9488]">
                          {formatVes(priceVes)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right align-top">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            product.isActive
                              ? 'bg-[#0D9488]/10 text-[#0D9488]'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {product.isActive ? 'Activo' : 'Inactivo'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void openDetailModal(product)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#0D9488] hover:text-[#0D9488]"
                        >
                          <Eye className="h-3 w-3" />
                          <span>Ver</span>
                        </button>
                        <button
                          type="button"
                          disabled={!canEdit}
                          title={
                            canEdit
                              ? 'Editar ficha del repuesto'
                              : 'Tu rol no tiene permisos de edición'
                          }
                          onClick={() =>
                            product.isKit
                              ? openEditKitModal(product)
                              : void openEditModal(product)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#7A1622] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#7A1622] hover:bg-[#7A1622]/5 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 disabled:hover:bg-white"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Editar</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}

              {paginatedProducts.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    No se encontraron productos que coincidan con los filtros.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Barra de paginación consistente con Punto de Venta */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <span>
            Mostrando{' '}
            <strong className="text-slate-900">
              {showingFrom}–{showingTo}
            </strong>{' '}
            de <strong className="text-slate-900">{totalCatalogCount}</strong>
          </span>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-medium text-slate-500">
                Mostrar:
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      setPageSize(size)
                      setCurrentPage(1)
                    }}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      pageSize === size
                        ? 'bg-[#7A1622] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeCurrentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={safeCurrentPage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Siguiente
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de creación / edición de producto y kit */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-400/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2
                id="catalog-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {editingId
                  ? `Editar Repuesto (${form.sku})`
                  : 'Registrar Nuevo Repuesto'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Cerrar modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveProduct}
              noValidate
              className="mt-4 space-y-4"
            >
              {/* Datos base del repuesto */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Código interno *
                  </span>
                  <input
                    type="text"
                    value={form.sku}
                    onFocus={() => clearFieldError('sku')}
                    onChange={(e) => {
                      clearFieldError('sku')
                      setForm((prev) => ({ ...prev, sku: e.target.value }))
                    }}
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('sku')}`}
                  />
                  {fieldErrors.sku && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.sku}
                    </p>
                  )}
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Código de fábrica / OEM (más reciente) *
                  </span>
                  <input
                    type="text"
                    value={form.oemCode}
                    onFocus={() => clearFieldError('oemCode')}
                    onChange={(e) => {
                      clearFieldError('oemCode')
                      setForm((prev) => ({ ...prev, oemCode: e.target.value }))
                    }}
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('oemCode')}`}
                  />
                  {fieldErrors.oemCode && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.oemCode}
                    </p>
                  )}
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700">
                  Nombre del repuesto *
                </span>
                <input
                  type="text"
                  value={form.name}
                  placeholder="Ej. Aceite 15W40 Mineral 1L o Juego de pastillas 4 piezas"
                  onFocus={() => clearFieldError('name')}
                  onChange={(e) => {
                    clearFieldError('name')
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }}
                  className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('name')}`}
                />
                {fieldErrors.name && (
                  <p className="text-[11px] font-medium text-red-600">
                    {fieldErrors.name}
                  </p>
                )}
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Marca fabricante *
                  </span>
                  <input
                    type="text"
                    value={form.brand}
                    onFocus={() => clearFieldError('brand')}
                    onChange={(e) => {
                      clearFieldError('brand')
                      setForm((prev) => ({ ...prev, brand: e.target.value }))
                    }}
                    placeholder="Ej. Denso, Akebono, Bosch"
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('brand')}`}
                  />
                  {fieldErrors.brand && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.brand}
                    </p>
                  )}
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Categoría *
                  </span>
                  {backendCategories.length > 0 ? (
                    <select
                      value={form.categoryId}
                      onFocus={() => clearFieldError('categoryId')}
                      onChange={(e) => {
                        clearFieldError('categoryId')
                        const selected = backendCategories.find(
                          (c) => c.id === e.target.value,
                        )
                        setForm((prev) => ({
                          ...prev,
                          categoryId: e.target.value,
                          category: selected?.name ?? prev.category,
                        }))
                      }}
                      className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('categoryId')}`}
                    >
                      {backendCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                          {cat.determinantVariableName
                            ? ` (${cat.determinantVariableName})`
                            : ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          category: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                    >
                      {EXPLICIT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  )}
                  {fieldErrors.categoryId && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.categoryId}
                    </p>
                  )}
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Unidad de Medida *
                  </span>
                  <select
                    value={form.unitMeasureId}
                    onFocus={() => clearFieldError('unitMeasureId')}
                    onChange={(e) => {
                      clearFieldError('unitMeasureId')
                      setForm((prev) => ({
                        ...prev,
                        unitMeasureId: e.target.value,
                      }))
                    }}
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('unitMeasureId')}`}
                  >
                    {backendUnitMeasures.length === 0 ? (
                      <option value="">Unidad estándar</option>
                    ) : (
                      backendUnitMeasures.map((um) => (
                        <option key={um.id} value={um.id}>
                          {um.code} — {um.name}
                        </option>
                      ))
                    )}
                  </select>
                  {fieldErrors.unitMeasureId && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.unitMeasureId}
                    </p>
                  )}
                </label>
              </div>

              {/* Precios y cálculo automático de margen */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Costo USD
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.costUsd}
                    onFocus={() => clearFieldError('costUsd')}
                    onChange={(e) => {
                      clearFieldError('costUsd')
                      const nextCost = e.target.value
                      setForm((prev) => ({
                        ...prev,
                        costUsd: nextCost,
                        marginPercent: computeMarginFromPrice(
                          nextCost,
                          prev.priceUsd,
                        ),
                      }))
                    }}
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('costUsd')}`}
                  />
                  {fieldErrors.costUsd && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.costUsd}
                    </p>
                  )}
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Precio Venta USD *
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.priceUsd}
                    onFocus={() => clearFieldError('priceUsd')}
                    onChange={(e) => {
                      clearFieldError('priceUsd')
                      const nextPrice = e.target.value
                      setForm((prev) => ({
                        ...prev,
                        priceUsd: nextPrice,
                        marginPercent: computeMarginFromPrice(
                          prev.costUsd,
                          nextPrice,
                        ),
                      }))
                    }}
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:outline-none ${getFieldBorderClass('priceUsd')}`}
                  />
                  {fieldErrors.priceUsd && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.priceUsd}
                    </p>
                  )}
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Margen calculado (%)
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    value={form.marginPercent}
                    onChange={(e) => {
                      const nextMargin = Number(e.target.value) || 0
                      setForm((prev) => ({
                        ...prev,
                        marginPercent: nextMargin,
                        priceUsd: computePriceFromMargin(
                          prev.costUsd,
                          nextMargin,
                        ),
                      }))
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#0D9488] focus:border-[#0D9488] focus:outline-none"
                  />
                </label>
              </div>

              {/* Códigos alternos */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-semibold text-slate-800">
                  Códigos alternos
                </p>

                {editingId &&
                  (rawProductsMap[editingId]?.productAlternateCodes?.length ??
                    0) > 0 && (
                    <ul className="space-y-1">
                      {rawProductsMap[editingId]?.productAlternateCodes?.map(
                        (alt) => (
                          <li
                            key={alt.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                          >
                            <span>
                              <strong className="font-mono">
                                {alt.alternateCode}
                              </strong>
                              {alt.brandReference
                                ? ` · ${alt.brandReference}`
                                : ''}
                            </span>
                            <span className="text-[11px] font-medium text-[#0D9488]">
                              {alt.technicalSource?.title ??
                                `Fuente #${alt.technicalSourceId}`}
                            </span>
                          </li>
                        ),
                      )}
                    </ul>
                  )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <div className="space-y-1">
                    <input
                      type="text"
                      value={draftAltCode}
                      onFocus={() => clearFieldError('altCode')}
                      onChange={(e) => {
                        clearFieldError('altCode')
                        setDraftAltCode(e.target.value)
                      }}
                      placeholder="Código alterno *"
                      className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none ${getFieldBorderClass('altCode')}`}
                    />
                    {fieldErrors.altCode && (
                      <p className="text-[11px] font-medium text-red-600">
                        {fieldErrors.altCode}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <select
                      value={draftAltSourceId}
                      onFocus={() => clearFieldError('altSourceId')}
                      onChange={(e) => {
                        clearFieldError('altSourceId')
                        setDraftAltSourceId(e.target.value)
                      }}
                      className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none ${getFieldBorderClass('altSourceId')}`}
                    >
                      <option value="">Seleccionar fuente técnica *</option>
                      {backendTechnicalSources.map((src) => (
                        <option key={src.id} value={src.id}>
                          {src.title}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.altSourceId && (
                      <p className="text-[11px] font-medium text-red-600">
                        {fieldErrors.altSourceId}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleAddAlternateCode}
                    className="h-fit self-start rounded-lg border border-[#0D9488] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-[#0D9488]/10"
                  >
                    + Añadir código
                  </button>
                </div>

                {form.newAlternateCodes.length > 0 && (
                  <ul className="space-y-1">
                    {form.newAlternateCodes.map((alt, index) => {
                      const src = backendTechnicalSources.find(
                        (s) => s.id === alt.technicalSourceId,
                      )
                      return (
                        <li
                          key={`${alt.alternateCode}-${index}`}
                          className="flex items-center justify-between rounded-lg border border-[#0D9488]/30 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <span>
                            <strong className="font-mono">
                              {alt.alternateCode}
                            </strong>{' '}
                            ·{' '}
                            <span className="text-[#0D9488]">
                              {src?.title ?? `Fuente #${alt.technicalSourceId}`}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveDraftAlternateCode(index)
                            }
                            aria-label="Eliminar código alterno"
                            className="text-slate-400 hover:text-[#7A1622]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>

              {/* Compatibilidad por vehículo / año y Fuente Técnica */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">

                {editingId &&
                  (rawProductsMap[editingId]?.productCompatibilities?.length ??
                    0) > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold text-slate-600">
                        Compatibilidades registradas:
                      </p>
                      {compatAuditSummary && (
                        <div
                          role="status"
                          className="rounded-lg border border-[#0D9488]/30 bg-[#0D9488]/5 p-2.5 text-[11px] text-slate-800"
                        >
                          <p className="font-bold text-[#0D9488]">
                            Auditoría de actualización de compatibilidad
                          </p>
                          <p>
                            <strong>Usuario:</strong> {compatAuditSummary.user}{' '}
                            · <strong>Fecha:</strong> {compatAuditSummary.date}
                          </p>
                          <p>
                            <strong>Anterior:</strong>{' '}
                            {compatAuditSummary.previousValue} →{' '}
                            <strong>Nuevo:</strong>{' '}
                            {compatAuditSummary.nextValue}
                          </p>
                        </div>
                      )}
                      <ul className="space-y-1.5">
                        {rawProductsMap[
                          editingId
                        ]?.productCompatibilities?.map((comp) => {
                          const targetLabel = comp.car
                            ? `${comp.car.carModel.carBrand.name} ${comp.car.carModel.name} (${comp.car.yearFrom}${comp.car.yearTo ? `–${comp.car.yearTo}` : '+'}) · ${comp.car.engine.code}`
                            : comp.engine
                              ? `Motor ${comp.engine.code} (${comp.engine.displacementL}L)`
                              : 'Vehículo / Motor registrado'
                          const verifier =
                            comp.verifiedByUser?.fullName ||
                            comp.verifiedByUser?.email ||
                            `Usuario #${comp.verifiedBy}`
                          const isEditingThisCompat =
                            editingCompatId === comp.id

                          return (
                            <li
                              key={comp.id}
                              className="space-y-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="font-semibold text-slate-800">
                                    {targetLabel}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    {comp.determinantVariableValue
                                      ? `${selectedBackendCategory?.determinantVariableName ?? 'Especificación'}: ${comp.determinantVariableValue} · `
                                      : ''}
                                    Fuente:{' '}
                                    <strong className="text-[#0D9488]">
                                      {comp.technicalSource?.title ??
                                        `#${comp.technicalSourceId}`}
                                    </strong>
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                    Verificado por: {verifier} ·{' '}
                                    {formatAuditDate(comp.createdAt)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => startEditCompatibility(comp)}
                                    className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:border-[#7A1622] hover:text-[#7A1622]"
                                  >
                                    Editar
                                  </button>
                                </div>
                              </div>

                              {isEditingThisCompat && (
                                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                    <select
                                      aria-label="Editar fuente técnica de compatibilidad"
                                      value={editCompatSourceId}
                                      onChange={(e) =>
                                        setEditCompatSourceId(e.target.value)
                                      }
                                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                                    >
                                      <option value="">
                                        Fuente técnica obligatoria *
                                      </option>
                                      {backendTechnicalSources.map((src) => (
                                        <option key={src.id} value={src.id}>
                                          {src.title}
                                        </option>
                                      ))}
                                    </select>
                                    <input
                                      type="text"
                                      value={editCompatDeterminantValue}
                                      onChange={(e) =>
                                        setEditCompatDeterminantValue(
                                          e.target.value,
                                        )
                                      }
                                      placeholder={
                                        selectedBackendCategory?.determinantVariableName ??
                                        'Variable determinante'
                                      }
                                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                                    />
                                    <input
                                      type="text"
                                      value={editCompatNotes}
                                      onChange={(e) =>
                                        setEditCompatNotes(e.target.value)
                                      }
                                      placeholder="Notas"
                                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                                    />
                                  </div>
                                  <div className="flex justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setEditingCompatId(null)}
                                      className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                                    >
                                      Cancelar
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isUpdatingCompat}
                                      onClick={() =>
                                        void handleSaveCompatibilityEdit(comp)
                                      }
                                      className="rounded bg-[#0D9488] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0B7D72] disabled:opacity-50"
                                    >
                                      {isUpdatingCompat
                                        ? 'Guardando...'
                                        : 'Guardar compatibilidad'}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )}

                <div className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-3">
                  <p className="text-[11px] font-semibold text-slate-700">
                    Añadir compatibilidad verificada:
                  </p>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div className="space-y-1">
                      <select
                        aria-label="Marca de vehículo"
                        value={compatBrandId}
                        onFocus={() => clearFieldError('compatBrandId')}
                        onChange={(e) => {
                          clearFieldError('compatBrandId')
                          clearFieldError('compatTarget')
                          setCompatBrandId(e.target.value)
                          setCompatModelId('')
                          setCompatCarId('')
                        }}
                        className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none ${getFieldBorderClass('compatBrandId')}`}
                      >
                        <option value="">Seleccionar marca *</option>
                        {compatBrands.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.compatBrandId && (
                        <p className="text-[11px] font-medium text-red-600">
                          {fieldErrors.compatBrandId}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <select
                        aria-label="Modelo de vehículo"
                        value={compatModelId}
                        disabled={!compatBrandId}
                        onFocus={() => clearFieldError('compatModelId')}
                        onChange={(e) => {
                          clearFieldError('compatModelId')
                          clearFieldError('compatTarget')
                          setCompatModelId(e.target.value)
                          setCompatCarId('')
                        }}
                        className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${getFieldBorderClass('compatModelId')}`}
                      >
                        <option value="">Seleccionar modelo *</option>
                        {compatModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.compatModelId && (
                        <p className="text-[11px] font-medium text-red-600">
                          {fieldErrors.compatModelId}
                        </p>
                      )}
                    </div>

                    <select
                      aria-label="Vehículo y año"
                      value={compatCarId}
                      disabled={!compatBrandId || !compatModelId}
                      onFocus={() => clearFieldError('compatTarget')}
                      onChange={(e) => {
                        clearFieldError('compatTarget')
                        setCompatCarId(e.target.value)
                        if (e.target.value) {
                          setCompatEngineId('')
                        }
                      }}
                      className={`h-fit rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${getFieldBorderClass('compatTarget')}`}
                    >
                      <option value="">Año / versión (opcional)...</option>
                        {compatCarsForSelection.map((car) => {
                          const yearLabel = car.yearTo
                            ? `${car.yearFrom}–${car.yearTo}`
                            : `${car.yearFrom}+`
                          const trimPart = car.versionTrim
                            ? ` · ${car.versionTrim}`
                            : ''
                          const transPart = car.transmission
                            ? ` · ${car.transmission}`
                            : ''
                          return (
                            <option key={car.id} value={car.id}>
                              {yearLabel} · {car.engine.code}{' '}
                              {car.engine.displacementL}L{trimPart}
                              {transPart}
                            </option>
                          )
                        })}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="space-y-1">
                        <select
                          aria-label="Motorización directa"
                          value={compatEngineId}
                          disabled={Boolean(compatCarId)}
                          onFocus={() => clearFieldError('compatTarget')}
                          onChange={(e) => {
                            clearFieldError('compatTarget')
                            setCompatEngineId(e.target.value)
                          }}
                          className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 ${getFieldBorderClass('compatTarget')}`}
                        >
                          <option value="">
                            O aplicar a toda motorización...
                          </option>
                          {backendEngines.map((eng) => (
                            <option key={eng.id} value={eng.id}>
                              {eng.code} · {eng.displacementL}L ({eng.fuelType})
                            </option>
                          ))}
                        </select>
                        {fieldErrors.compatTarget && (
                          <p className="text-[11px] font-medium text-red-600">
                            {fieldErrors.compatTarget}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <select
                          aria-label="Fuente técnica de compatibilidad"
                          value={compatSourceId}
                          onFocus={() => clearFieldError('compatSourceId')}
                          onChange={(e) => {
                            clearFieldError('compatSourceId')
                            setCompatSourceId(e.target.value)
                          }}
                          className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none ${getFieldBorderClass('compatSourceId')}`}
                        >
                          <option value="">Seleccionar fuente técnica *</option>
                          {backendTechnicalSources.map((src) => (
                            <option key={src.id} value={src.id}>
                              {src.title}
                            </option>
                          ))}
                        </select>
                        {fieldErrors.compatSourceId && (
                          <p className="text-[11px] font-medium text-red-600">
                            {fieldErrors.compatSourceId}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-3">
                      {selectedBackendCategory?.determinantVariableName && (
                        <label className="block space-y-1 text-[11px]">
                          <span className="font-semibold text-slate-700">
                            {selectedBackendCategory.determinantVariableName}{' '}
                            <span className="text-[#7A1622]">*</span>
                          </span>
                          <input
                            type="text"
                            value={compatDeterminantValue}
                            onFocus={() =>
                              clearFieldError('compatDeterminantValue')
                            }
                            onChange={(e) => {
                              clearFieldError('compatDeterminantValue')
                              setCompatDeterminantValue(e.target.value)
                            }}
                            placeholder={`Ej. Delantero, 275 mm...`}
                            className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none ${getFieldBorderClass('compatDeterminantValue')}`}
                          />
                          {fieldErrors.compatDeterminantValue && (
                            <p className="text-[11px] font-medium text-red-600">
                              {fieldErrors.compatDeterminantValue}
                            </p>
                          )}
                        </label>
                      )}
                      <input
                        type="text"
                        value={compatNotes}
                        onChange={(e) => setCompatNotes(e.target.value)}
                        placeholder="Notas técnicas (opcional)"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 sm:col-span-1"
                      />
                      <button
                        type="button"
                        onClick={handleAddCompatibility}
                        className="rounded-lg border border-[#0D9488] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-[#0D9488]/10"
                      >
                        + Añadir compatibilidad
                      </button>
                    </div>

                    {form.newCompatibilities.length > 0 && (
                      <ul className="space-y-1 pt-1">
                        {form.newCompatibilities.map((comp, index) => {
                          const car = backendCars.find(
                            (c) => c.id === comp.carId,
                          )
                          const eng = backendEngines.find(
                            (e) => e.id === comp.engineId,
                          )
                          const src = backendTechnicalSources.find(
                            (s) => s.id === comp.technicalSourceId,
                          )
                          const label = car
                            ? `${car.carModel.carBrand.name} ${car.carModel.name} (${car.yearFrom}${car.yearTo ? `–${car.yearTo}` : '+'})`
                            : eng
                              ? `Motor ${eng.code} ${eng.displacementL}L`
                              : 'Compatibilidad'
                          return (
                            <li
                              key={`${comp.carId}-${comp.engineId}-${index}`}
                              className="flex items-center justify-between rounded-lg border border-[#0D9488]/30 bg-[#0D9488]/5 px-2.5 py-1.5 text-xs"
                            >
                              <span>
                                <strong>{label}</strong> ·{' '}
                                {comp.determinantVariableValue
                                  ? `${comp.determinantVariableValue} · `
                                  : ''}
                                <span className="text-[#0D9488]">
                                  {src?.title ??
                                    `Fuente #${comp.technicalSourceId}`}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleRemoveDraftCompatibility(index)
                                }
                                aria-label="Eliminar compatibilidad"
                                className="text-slate-400 hover:text-[#7A1622]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
              </div>

              {/* Equivalencias reales (acordeón opcional) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() =>
                    setShowEquivalencesAccordion((prev) => !prev)
                  }
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100/70"
                >
                  <span>
                    + Equivalencias entre repuestos del catálogo (opcional)
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 transition-transform ${
                      showEquivalencesAccordion ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showEquivalencesAccordion && (
                  <div className="space-y-2.5 border-t border-slate-200 p-3.5">

                {editingId &&
                  ((rawProductsMap[editingId]?.productEquivalencesAsProduct
                    ?.length ?? 0) > 0 ||
                    (rawProductsMap[editingId]
                      ?.productEquivalencesAsEquivalentProduct?.length ?? 0) >
                      0) && (
                    <ul className="space-y-1">
                      {rawProductsMap[
                        editingId
                      ]?.productEquivalencesAsProduct?.map((eq) => (
                        <li
                          key={eq.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <span>
                            <strong className="font-mono">
                              {eq.equivalentProduct?.internalSku ??
                                eq.equivalentProductId}
                            </strong>{' '}
                            · {eq.equivalentProduct?.name ?? 'Equivalente'} (
                            {eq.isBidirectional
                              ? 'Bidireccional'
                              : 'Unidireccional'}
                            )
                          </span>
                          <span className="text-[11px] font-medium text-[#0D9488]">
                            {eq.technicalSource?.title ??
                              `Fuente #${eq.technicalSourceId}`}
                          </span>
                        </li>
                      ))}
                      {rawProductsMap[
                        editingId
                      ]?.productEquivalencesAsEquivalentProduct?.map((eq) => (
                        <li
                          key={eq.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <span>
                            <strong className="font-mono">
                              {eq.product?.internalSku ?? eq.productId}
                            </strong>{' '}
                            · {eq.product?.name ?? 'Equivalente'} (
                            {eq.isBidirectional
                              ? 'Bidireccional'
                              : 'Referencia inversa'}
                            )
                          </span>
                          <span className="text-[11px] font-medium text-[#0D9488]">
                            {eq.technicalSource?.title ??
                              `Fuente #${eq.technicalSourceId}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <div
                      className={
                        fieldErrors.eqProductId
                          ? 'rounded-lg ring-2 ring-red-500/40'
                          : ''
                      }
                    >
                      <SearchableFilterCombobox
                        options={equivalenceProductLookup.options}
                        value={
                          equivalenceProductLookup.idToLabel.get(
                            draftEqProductId,
                          ) ?? 'ALL'
                        }
                        allLabel="Seleccionar producto equivalente..."
                        placeholder="Buscar por código, OEM, nombre o marca..."
                        ariaLabel="Producto equivalente"
                        onChange={(selectedLabel) => {
                          clearFieldError('eqProductId')
                          if (selectedLabel === 'ALL') {
                            setDraftEqProductId('')
                            return
                          }
                          setDraftEqProductId(
                            equivalenceProductLookup.labelToId.get(
                              selectedLabel,
                            ) ?? '',
                          )
                        }}
                      />
                    </div>
                    {fieldErrors.eqProductId && (
                      <p className="text-[11px] font-medium text-red-600">
                        {fieldErrors.eqProductId}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <select
                      aria-label="Fuente técnica de equivalencia"
                      value={draftEqSourceId}
                      onFocus={() => clearFieldError('eqSourceId')}
                      onChange={(e) => {
                        clearFieldError('eqSourceId')
                        setDraftEqSourceId(e.target.value)
                      }}
                      className={`w-full rounded-lg border bg-white px-2.5 py-2 text-xs text-slate-900 focus:outline-none ${getFieldBorderClass('eqSourceId')}`}
                    >
                      <option value="">Seleccionar fuente técnica *</option>
                      {backendTechnicalSources.map((src) => (
                        <option key={src.id} value={src.id}>
                          {src.title}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.eqSourceId && (
                      <p className="text-[11px] font-medium text-red-600">
                        {fieldErrors.eqSourceId}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={draftEqBidirectional}
                      onChange={(e) =>
                        setDraftEqBidirectional(e.target.checked)
                      }
                      className="rounded border-slate-300 text-[#0D9488]"
                    />
                    <span>Bidireccional</span>
                  </label>
                  <input
                    type="text"
                    value={draftEqNotes}
                    onChange={(e) => setDraftEqNotes(e.target.value)}
                    placeholder="Notas (ej. Misma rosca y potencia)"
                    className="min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleAddRealEquivalence}
                    className="rounded-lg border border-[#0D9488] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-[#0D9488]/10"
                  >
                    + Añadir equivalencia
                  </button>
                </div>

                {form.newEquivalences.length > 0 && (
                  <ul className="space-y-1 pt-1">
                    {form.newEquivalences.map((eq, index) => {
                      const prod = products.find(
                        (p) => p.id === eq.equivalentProductId,
                      )
                      const src = backendTechnicalSources.find(
                        (s) => s.id === eq.technicalSourceId,
                      )
                      return (
                        <li
                          key={`${eq.equivalentProductId}-${index}`}
                          className="flex items-center justify-between rounded-lg border border-[#0D9488]/30 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <span>
                            <strong className="font-mono">
                              {prod?.sku ?? eq.equivalentProductId}
                            </strong>{' '}
                            · {prod?.name ?? 'Equivalente'} (
                            {eq.isBidirectional
                              ? 'Bidireccional'
                              : 'Unidireccional'}
                            ) ·{' '}
                            <span className="text-[#0D9488]">
                              {src?.title ?? `Fuente #${eq.technicalSourceId}`}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftEquivalence(index)}
                            aria-label="Eliminar equivalencia"
                            className="text-slate-400 hover:text-[#7A1622]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
                  </div>
                )}
              </div>

              <div className="sticky -bottom-4 z-10 -mx-4 -mb-4 space-y-3 border-t border-slate-200 bg-white/95 px-4 pb-4 pt-3 backdrop-blur-sm sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6 sm:pb-6">
                {modalError && (
                  <HomologatedErrorAlert
                    error={modalError}
                    onDismiss={() => setModalError(null)}
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          isActive: e.target.checked,
                        }))
                      }
                      className="rounded border-slate-300 text-[#7A1622]"
                    />
                    <span>Producto activo en catálogo</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSaving
                        ? 'Guardando...'
                        : editingId
                          ? 'Guardar Cambios'
                          : 'Crear Producto'}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Ficha Técnica en modo solo lectura (Ver) */}
      {detailProduct &&
        (() => {
          const raw = rawProductsMap[detailProduct.id]
          const qtyAvailable = raw
            ? Number(raw.qtyAvailable)
            : detailProduct.stockAvailable
          const unitLabel = raw?.unitMeasure
            ? `${raw.unitMeasure.code} (${raw.unitMeasure.name})`
            : 'UND'
          const priceVes = convertUsdToVes(
            detailProduct.priceUsd,
            bcvRate.rate,
          )
          const altCodes = raw?.productAlternateCodes ?? []
          const compatibilities = raw?.productCompatibilities ?? []
          const eqAsSource = raw?.productEquivalencesAsProduct ?? []
          const eqAsTarget = raw?.productEquivalencesAsEquivalentProduct ?? []

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-400/40 p-4 backdrop-blur-[1px]"
              role="dialog"
              aria-modal="true"
              aria-labelledby="detail-modal-title"
            >
              <div className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6">
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#7A1622]">
                        {detailProduct.sku}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                        Original: {detailProduct.oemCode}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          detailProduct.isActive
                            ? 'bg-[#0D9488]/10 text-[#0D9488]'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {detailProduct.isActive ? 'Activo' : 'Inactivo'}
                      </span>
                    </div>
                    <h2
                      id="detail-modal-title"
                      className="mt-1 text-lg font-bold text-slate-900"
                    >
                      {detailProduct.name}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {detailProduct.brand} ·{' '}
                      {inferProductCategory(detailProduct)} · Unidad:{' '}
                      {unitLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailProduct(null)}
                    aria-label="Cerrar ficha técnica"
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Resumen financiero y existencias */}
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-[#F8F9FA] p-3.5 text-xs sm:grid-cols-4">
                  <div>
                    <p className="text-[11px] text-slate-500">Costo USD</p>
                    <p className="font-bold text-slate-900 tabular-nums">
                      {formatUsd(detailProduct.costUsd)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Margen</p>
                    <p className="font-bold text-slate-900 tabular-nums">
                      +{detailProduct.marginPercent}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">
                      Precio Venta
                    </p>
                    <p className="font-bold text-slate-900 tabular-nums">
                      {formatUsd(detailProduct.priceUsd)}
                    </p>
                    <p className="text-[11px] font-semibold text-[#0D9488] tabular-nums">
                      {formatVes(priceVes)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Existencias</p>
                    <p
                      className={`font-bold tabular-nums ${
                        qtyAvailable <= 0 ? 'text-amber-700' : 'text-[#0D9488]'
                      }`}
                    >
                      {qtyAvailable <= 0
                        ? `Sin stock (0 ${raw?.unitMeasure?.code ?? 'UND'})`
                        : `${qtyAvailable} ${raw?.unitMeasure?.code ?? 'UND'}`}
                    </p>
                  </div>
                </div>

                {/* Códigos alternos */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                  <h3 className="font-bold text-slate-900">
                    Códigos alternos ({altCodes.length})
                  </h3>
                  {altCodes.length === 0 ? (
                    <p className="text-slate-500">
                      Sin códigos alternos registrados.
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {altCodes.map((alt) => (
                        <li
                          key={alt.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                        >
                          <span>
                            <strong className="font-mono">
                              {alt.alternateCode}
                            </strong>
                            {alt.brandReference
                              ? ` · ${alt.brandReference}`
                              : ''}
                          </span>
                          <span className="text-[11px] font-medium text-[#0D9488]">
                            {alt.technicalSource?.title ??
                              `Fuente #${alt.technicalSourceId}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Compatibilidades por vehículo / motor */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900">
                      Compatibilidades ({compatibilities.length})
                    </h3>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      {detailProduct.compatibilityScope === 'universal'
                        ? 'Universal Verificado'
                        : detailProduct.compatibilityScope === 'pending'
                          ? 'Pendiente de verificación'
                          : 'Específica por vehículo'}
                    </span>
                  </div>

                  {compatibilities.length === 0 ? (
                    <p className="text-slate-500">
                      {detailProduct.compatibilityScope === 'universal'
                        ? 'Aplicación universal verificada (no requiere filas por vehículo).'
                        : 'Sin compatibilidades registradas por vehículo/motor.'}
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {compatibilities.map((comp) => {
                        const targetLabel = comp.car
                          ? `${comp.car.carModel.carBrand.name} ${comp.car.carModel.name} (${comp.car.yearFrom}${comp.car.yearTo ? `–${comp.car.yearTo}` : '+'}) · ${comp.car.engine.code} ${comp.car.engine.displacementL}L`
                          : comp.engine
                            ? `Motor ${comp.engine.code} (${comp.engine.displacementL}L)`
                            : 'Vehículo / Motor registrado'
                        const verifier =
                          comp.verifiedByUser?.fullName ||
                          comp.verifiedByUser?.email ||
                          `Usuario #${comp.verifiedBy}`
                        const detVarName =
                          raw?.category.determinantVariableName ??
                          detailProduct.determinantVariableName ??
                          'Especificación'
                        return (
                          <li
                            key={comp.id}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="font-semibold text-slate-900">
                                {targetLabel}
                              </p>
                              {comp.determinantVariableValue && (
                                <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-800 shadow-2xs ring-1 ring-slate-200">
                                  {detVarName}: {comp.determinantVariableValue}
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="inline-flex items-center rounded-md border border-[#0D9488]/30 bg-[#0D9488]/10 px-2 py-0.5 font-semibold text-[#0D9488]">
                                Fuente técnica:{' '}
                                {comp.technicalSource?.title ??
                                  `#${comp.technicalSourceId}`}
                              </span>
                              <span className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700">
                                Verificado por: <strong className="ml-1">{verifier}</strong> ·{' '}
                                {formatAuditDate(comp.createdAt)}
                              </span>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>

                {/* Equivalencias cruzadas */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                  <h3 className="font-bold text-slate-900">
                    Equivalencias cruzadas (
                    {eqAsSource.length + eqAsTarget.length})
                  </h3>
                  {eqAsSource.length + eqAsTarget.length === 0 ? (
                    <p className="text-slate-500">
                      Sin equivalencias cruzadas registradas.
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {eqAsSource.map((eq) => (
                        <li
                          key={eq.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                        >
                          <span>
                            <strong className="font-mono">
                              {eq.equivalentProduct?.internalSku ??
                                eq.equivalentProductId}
                            </strong>{' '}
                            · {eq.equivalentProduct?.name ?? 'Equivalente'} (
                            {eq.isBidirectional
                              ? 'Bidireccional'
                              : 'Unidireccional'}
                            )
                          </span>
                          <span className="text-[11px] font-medium text-[#0D9488]">
                            {eq.technicalSource?.title ??
                              `Fuente #${eq.technicalSourceId}`}
                          </span>
                        </li>
                      ))}
                      {eqAsTarget.map((eq) => (
                        <li
                          key={eq.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                        >
                          <span>
                            <strong className="font-mono">
                              {eq.product?.internalSku ?? eq.productId}
                            </strong>{' '}
                            · {eq.product?.name ?? 'Equivalente'} (
                            {eq.isBidirectional
                              ? 'Bidireccional'
                              : 'Referencia inversa'}
                            )
                          </span>
                          <span className="text-[11px] font-medium text-[#0D9488]">
                            {eq.technicalSource?.title ??
                              `Fuente #${eq.technicalSourceId}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                  {!canEdit ? (
                    <p className="text-[11px] font-medium text-slate-500">
                      Modo solo lectura: tu rol no tiene permisos para modificar
                      el catálogo
                    </p>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailProduct(null)}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cerrar
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = detailProduct
                          setDetailProduct(null)
                          if (target.isKit) {
                            openEditKitModal(target)
                          } else {
                            void openEditModal(target)
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Editar ficha</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )
        })()}

      {/* Modal dedicado de Creación / Edición de Kit / Combo */}
      {kitModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-400/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kit-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-[#7A1622]" />
                <h2
                  id="kit-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  {editingId
                    ? `Editar Kit / Combo (${kitForm.sku})`
                    : 'Crear Kit / Combo de Repuestos'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setKitModalOpen(false)}
                aria-label="Cerrar modal de kit"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveKit} className="mt-4 space-y-4">
              {kitError && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                  {kitError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Código SKU del Kit *
                  </span>
                  <input
                    type="text"
                    required
                    value={kitForm.sku}
                    onChange={(e) =>
                      setKitForm((prev) => ({ ...prev, sku: e.target.value }))
                    }
                    placeholder="Ej. KIT-AFN-20K"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Nombre del Kit *
                  </span>
                  <input
                    type="text"
                    required
                    value={kitForm.name}
                    onChange={(e) =>
                      setKitForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="Ej. Kit Afinación Mayor 20.000 km"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">Marca</span>
                  <input
                    type="text"
                    value={kitForm.brand}
                    onChange={(e) =>
                      setKitForm((prev) => ({ ...prev, brand: e.target.value }))
                    }
                    placeholder="Ej. ACDelco / Multimarca"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">Gama</span>
                  <select
                    value={kitForm.gama}
                    onChange={(e) =>
                      setKitForm((prev) => ({
                        ...prev,
                        gama: e.target.value as ProductGama,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  >
                    <option value="OEM">OEM</option>
                    <option value="Aftermarket">Aftermarket</option>
                    <option value="Genérico">Genérico</option>
                  </select>
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Vehículos compatibles
                  </span>
                  <input
                    type="text"
                    value={kitForm.compatibleVehicles}
                    onChange={(e) =>
                      setKitForm((prev) => ({
                        ...prev,
                        compatibleVehicles: e.target.value,
                      }))
                    }
                    placeholder="Ej. Toyota Corolla 1.8L"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>
              </div>

              {/* Selector buscable de componentes del catálogo */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-800">
                    Agregar repuestos del catálogo al Kit *
                  </p>
                  <SearchableFilterCombobox
                    options={individualPartOptions}
                    value="ALL"
                    allLabel="Buscar y seleccionar repuesto del catálogo..."
                    placeholder="Buscar por código o nombre..."
                    ariaLabel="Agregar componente al kit"
                    onChange={handleAddKitComponent}
                  />
                </div>

                {kitItems.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-4 text-center text-xs text-slate-500">
                    Aún no has agregado componentes. Usa el buscador superior
                    para armar el combo.
                  </p>
                ) : (
                  <ul className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                    {kitItems.map((item) => (
                      <li
                        key={item.sku}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-mono font-bold text-[#7A1622]">
                            {item.sku}
                          </p>
                          <p className="truncate text-slate-700">
                            {item.name} ·{' '}
                            <span className="font-semibold text-slate-900">
                              {formatUsd(item.unitCostUsd)} c/u
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateKitComponentQty(item.sku, -1)
                              }
                              aria-label={`Disminuir cantidad de ${item.sku}`}
                              className="px-2 py-1 text-slate-600 hover:text-slate-900"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="min-w-[24px] text-center font-mono font-bold text-slate-900">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateKitComponentQty(item.sku, 1)
                              }
                              aria-label={`Aumentar cantidad de ${item.sku}`}
                              className="px-2 py-1 text-slate-600 hover:text-slate-900"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveKitComponent(item.sku)}
                            aria-label={`Quitar ${item.sku}`}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Costo Acumulado + Margen + Precio Venta Bidireccional */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                  <span className="block font-semibold text-slate-600">
                    Costo Acumulado
                  </span>
                  <span className="block font-mono text-base font-bold text-slate-900">
                    {formatUsd(accumulatedKitCostUsd)}
                  </span>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Margen (%)
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    value={kitForm.marginPercent}
                    onChange={(e) => {
                      const nextMargin = Number(e.target.value) || 0
                      setKitForm((prev) => ({
                        ...prev,
                        marginPercent: nextMargin,
                        priceUsd: computePriceFromMargin(
                          accumulatedKitCostUsd,
                          nextMargin,
                        ),
                      }))
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Precio Venta USD
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={kitForm.priceUsd}
                    onChange={(e) => {
                      const nextPrice = e.target.value
                      setKitForm((prev) => ({
                        ...prev,
                        priceUsd: nextPrice,
                        marginPercent: computeMarginFromPrice(
                          accumulatedKitCostUsd,
                          nextPrice,
                        ),
                      }))
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={kitForm.isActive}
                    onChange={(e) =>
                      setKitForm((prev) => ({
                        ...prev,
                        isActive: e.target.checked,
                      }))
                    }
                    className="rounded border-slate-300 text-[#7A1622]"
                  />
                  <span>Kit activo en catálogo</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setKitModalOpen(false)}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B]"
                  >
                    {editingId ? 'Guardar Cambios' : 'Crear Kit / Combo'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
