import {
  GitCompare,
  Layers,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import {
  convertUsdToVes,
  formatUsd,
  formatVes,
} from '../../common/utils/currency'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import { SearchableFilterCombobox } from '../components/searchable-filter-combobox'
import { createLocalCatalogService } from '../services/catalog-service'
import type {
  CatalogProduct,
  CompatibilityScope,
  EquivalenceType,
  PricingMode,
  ProductEquivalence,
  ProductGama,
} from '../types/operations'
import {
  extractCategoryOptions,
  extractEngineOptionsForVehicle,
  extractVehicleOptions,
  inferProductCategory,
  matchesCategoryFilter,
  matchesVehicleAndEngine,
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
  gama: ProductGama
  category: string
  oemCode: string
  costUsd: string
  marginPercent: number
  priceUsd: string
  pricingMode: PricingMode
  bandMinPercent: number
  bandMaxPercent: number
  isActive: boolean
  hasDeterminantVariable: boolean
  determinantVariableName: string
  determinantVariableValue: string
  compatibilityScope: CompatibilityScope
  technicalSource: string
  equivalences: ProductEquivalence[]
  warehouseLocation: string
  stockAvailable: number
  compatibleVehicles: string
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

function createEmptyFormState(): ProductFormState {
  return {
    sku: '',
    name: '',
    brand: '',
    gama: 'OEM',
    category: 'Frenos',
    oemCode: '',
    costUsd: '0.00',
    marginPercent: 30,
    priceUsd: '0.00',
    pricingMode: 'cost_margin',
    bandMinPercent: 20,
    bandMaxPercent: 45,
    isActive: true,
    hasDeterminantVariable: false,
    determinantVariableName: '',
    determinantVariableValue: '',
    compatibilityScope: 'specific',
    technicalSource: '',
    equivalences: [],
    warehouseLocation: 'Almacén A · Pasillo 01 · Estante A · Nivel 1',
    stockAvailable: 0,
    compatibleVehicles: '',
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

function productToFormState(product: CatalogProduct): ProductFormState {
  return {
    sku: product.sku,
    name: product.name,
    brand: product.brand,
    gama: product.gama,
    category: inferProductCategory(product),
    oemCode: product.oemCode,
    costUsd: product.costUsd,
    marginPercent: product.marginPercent,
    priceUsd: product.priceUsd,
    pricingMode: product.pricingMode ?? 'cost_margin',
    bandMinPercent: product.bandMinPercent ?? 20,
    bandMaxPercent: product.bandMaxPercent ?? 45,
    isActive: product.isActive,
    hasDeterminantVariable: product.hasDeterminantVariable,
    determinantVariableName: product.determinantVariableName ?? '',
    determinantVariableValue: product.determinantVariableValue ?? '',
    compatibilityScope: product.compatibilityScope ?? 'specific',
    technicalSource: product.technicalSource ?? '',
    equivalences: [...product.equivalences],
    warehouseLocation: product.warehouseLocation,
    stockAvailable: product.stockAvailable,
    compatibleVehicles: product.compatibleVehicles,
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

/**
 * Pantalla de Catálogo de Repuestos (/admin/catalogo).
 */
export function CatalogPage() {
  const { user, bcvRate, currencyMode } = useBackofficeAuth()
  const { products, upsertProduct } = useBackofficeData()
  const catalogService = useMemo(
    () =>
      createLocalCatalogService({
        getProducts: () => products,
        upsertProduct,
      }),
    [products, upsertProduct],
  )
  const canEdit =
    user?.role === 'GESTOR_CATALOGO' || user?.role === 'ADMIN_SISTEMA'

  const [searchTerm, setSearchTerm] = useState('')
  const [gamaFilter, setGamaFilter] = useState<'ALL' | ProductGama>('ALL')
  const [compatibilityFilter, setCompatibilityFilter] = useState<
    'ALL' | CompatibilityScope
  >('ALL')
  const [vehicleFilter, setVehicleFilter] = useState('ALL')
  const [engineFilter, setEngineFilter] = useState('ALL')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [onlyDeterminant, setOnlyDeterminant] = useState(false)
  const [onlyKits, setOnlyKits] = useState(false)
  const [pageSize, setPageSize] = useState<CatalogPageSize>(50)
  const [currentPage, setCurrentPage] = useState(1)

  const vehicleOptions = useMemo(
    () => extractVehicleOptions(products),
    [products],
  )
  const engineOptions = useMemo(
    () => extractEngineOptionsForVehicle(products, vehicleFilter),
    [products, vehicleFilter],
  )
  const categoryOptions = useMemo(
    () => extractCategoryOptions(products),
    [products],
  )

  const handleVehicleChange = (nextVehicle: string) => {
    setVehicleFilter(nextVehicle)
    if (nextVehicle !== 'ALL' && engineFilter !== 'ALL') {
      const validEngines = extractEngineOptionsForVehicle(products, nextVehicle)
      if (!validEngines.includes(engineFilter)) {
        setEngineFilter('ALL')
      }
    }
    setCurrentPage(1)
  }

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<ProductFormState>(() =>
    createEmptyFormState(),
  )
  const [formError, setFormError] = useState<string | null>(null)
  const [kitModalOpen, setKitModalOpen] = useState(false)
  const [kitForm, setKitForm] = useState<KitFormState>(() =>
    createEmptyKitFormState(),
  )
  const [kitItems, setKitItems] = useState<KitComponentDraft[]>([])
  const [kitError, setKitError] = useState<string | null>(null)
  const [newEqSku, setNewEqSku] = useState('')
  const [newEqBrand, setNewEqBrand] = useState('')
  const [newEqType, setNewEqType] = useState<EquivalenceType>('Directo')
  const [auditNotice, setAuditNotice] = useState<string | null>(null)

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
      if (gamaFilter !== 'ALL' && product.gama !== gamaFilter) {
        return false
      }
      const effectiveScope = product.compatibilityScope ?? 'specific'
      if (
        compatibilityFilter !== 'ALL' &&
        effectiveScope !== compatibilityFilter
      ) {
        return false
      }
      if (!matchesCategoryFilter(product, categoryFilter)) {
        return false
      }
      if (!matchesVehicleAndEngine(product, vehicleFilter, engineFilter)) {
        return false
      }
      if (onlyDeterminant && !product.hasDeterminantVariable) {
        return false
      }
      if (onlyKits && !product.isKit) {
        return false
      }
      if (!query) {
        return true
      }
      return (
        product.sku.toLowerCase().includes(query) ||
        product.name.toLowerCase().includes(query) ||
        product.oemCode.toLowerCase().includes(query) ||
        product.brand.toLowerCase().includes(query) ||
        product.compatibleVehicles.toLowerCase().includes(query)
      )
    })
  }, [
    products,
    searchTerm,
    gamaFilter,
    compatibilityFilter,
    categoryFilter,
    vehicleFilter,
    engineFilter,
    onlyDeterminant,
    onlyKits,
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

  const openCreateModal = () => {
    setEditingId(null)
    setForm(createEmptyFormState())
    setFormError(null)
    setNewEqSku('')
    setNewEqBrand('')
    setModalOpen(true)
  }

  const openEditModal = (product: CatalogProduct) => {
    setEditingId(product.id)
    setForm(productToFormState(product))
    setFormError(null)
    setNewEqSku('')
    setNewEqBrand('')
    setModalOpen(true)
  }

  const openCreateKitModal = () => {
    setEditingId(null)
    setKitForm(createEmptyKitFormState())
    setKitItems([])
    setKitError(null)
    setKitModalOpen(true)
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

  const handleAddEquivalence = () => {
    if (!newEqSku.trim() || !newEqBrand.trim()) {
      return
    }
    setForm((prev) => ({
      ...prev,
      equivalences: [
        ...prev.equivalences,
        {
          sku: newEqSku.trim().toUpperCase(),
          brand: newEqBrand.trim(),
          type: newEqType,
        },
      ],
    }))
    setNewEqSku('')
    setNewEqBrand('')
  }

  const handleRemoveEquivalence = (index: number) => {
    setForm((prev) => ({
      ...prev,
      equivalences: prev.equivalences.filter((_, idx) => idx !== index),
    }))
  }

  const handleSaveProduct = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canEdit || !form.sku.trim() || !form.name.trim()) {
      return
    }

    if (
      (form.compatibilityScope === 'specific' ||
        form.compatibilityScope === 'universal') &&
      !form.technicalSource.trim()
    ) {
      setFormError(
        'La fuente técnica es obligatoria cuando la compatibilidad es específica o universal verificada.',
      )
      return
    }

    if (
      form.pricingMode === 'band' &&
      !(
        form.bandMinPercent <= form.marginPercent &&
        form.marginPercent <= form.bandMaxPercent
      )
    ) {
      setFormError(
        'En modo Banda Piso / Techo debe cumplirse: Piso % <= Tarifa Pública % <= Techo %.',
      )
      return
    }

    const isVerified =
      form.compatibilityScope === 'specific' ||
      form.compatibilityScope === 'universal'

    const nextProduct: CatalogProduct = {
      id: editingId ?? generateUuidV7(),
      sku: form.sku.trim().toUpperCase(),
      name: form.name.trim(),
      brand: form.brand.trim() || 'Genérica',
      gama: form.gama,
      category: form.category.trim() || undefined,
      oemCode: form.oemCode.trim() || 'N/A',
      costUsd: Number(form.costUsd || 0).toFixed(2),
      marginPercent: form.marginPercent,
      priceUsd: Number(form.priceUsd || 0).toFixed(2),
      pricingMode: form.pricingMode,
      bandMinPercent:
        form.pricingMode === 'band' ? form.bandMinPercent : undefined,
      bandMaxPercent:
        form.pricingMode === 'band' ? form.bandMaxPercent : undefined,
      isActive: form.isActive,
      isKit: false,
      kitComponents: [],
      hasDeterminantVariable: form.hasDeterminantVariable,
      determinantVariableName: form.hasDeterminantVariable
        ? form.determinantVariableName.trim()
        : undefined,
      determinantVariableValue: form.hasDeterminantVariable
        ? form.determinantVariableValue.trim()
        : undefined,
      compatibilityScope: form.compatibilityScope,
      technicalSource: form.technicalSource.trim() || undefined,
      verifiedBy: isVerified
        ? (user?.email ?? 'operador@karsys.com')
        : undefined,
      equivalences: form.equivalences,
      warehouseLocation: form.warehouseLocation.trim(),
      stockAvailable: form.stockAvailable,
      compatibleVehicles: form.compatibleVehicles.trim(),
    }

    setFormError(null)
    void (editingId
      ? catalogService.updateProduct(nextProduct)
      : catalogService.createProduct(nextProduct))
    setAuditNotice(
      editingId
        ? `Cambios guardados correctamente para el repuesto ${nextProduct.sku} (${user?.email ?? 'sistema'}).`
        : `Nuevo repuesto ${nextProduct.sku} creado y guardado correctamente.`,
    )

    setModalOpen(false)
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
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
              onClick={openCreateKitModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#7A1622] bg-white px-3.5 py-2 text-xs font-semibold text-[#7A1622] shadow-xs transition-colors hover:bg-[#7A1622]/5"
            >
              <Layers className="h-4 w-4" />
              <span>+ Crear Kit / Combo</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B]"
            >
              <Plus className="h-4 w-4" />
              <span>+ Nuevo Repuesto</span>
            </button>
          </div>
        ) : (
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
            Modo solo lectura (RBAC)
          </span>
        )}
      </div>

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

      {/* Barra de búsqueda y filtros */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value)
                setCurrentPage(1)
              }}
              placeholder="Buscar por código, OEM, repuesto, marca o vehículo..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filtrar por gama"
              value={gamaFilter}
              onChange={(event) => {
                setGamaFilter(event.target.value as 'ALL' | ProductGama)
                setCurrentPage(1)
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-[#7A1622] focus:outline-none"
            >
              <option value="ALL">Todas las gamas</option>
              <option value="OEM">OEM</option>
              <option value="Aftermarket">Aftermarket</option>
              <option value="Genérico">Genérico</option>
            </select>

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
              <span>Con especificación técnica</span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={onlyKits}
                onChange={(event) => {
                  setOnlyKits(event.target.checked)
                  setCurrentPage(1)
                }}
                className="rounded border-slate-300 text-[#7A1622] focus:ring-[#7A1622]"
              />
              <span>Solo Kits</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <SearchableFilterCombobox
            options={vehicleOptions}
            value={vehicleFilter}
            allLabel="Todos los vehículos"
            placeholder="Buscar vehículo..."
            ariaLabel="Filtrar por vehículo"
            onChange={handleVehicleChange}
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

          <select
            aria-label="Filtrar por estado de compatibilidad"
            value={compatibilityFilter}
            onChange={(event) => {
              setCompatibilityFilter(
                event.target.value as 'ALL' | CompatibilityScope,
              )
              setCurrentPage(1)
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-[#7A1622] focus:outline-none"
          >
            <option value="ALL">Todas las compatibilidades</option>
            <option value="specific">Específicas</option>
            <option value="universal">Universales</option>
            <option value="pending">Pendientes</option>
          </select>
        </div>
      </div>

      {/* Tabla de catálogo (6 columnas limpias, condensada en móvil) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="max-h-[520px] overflow-x-auto overflow-y-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50">
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-3 sm:px-4">Código / OEM</th>
                <th className="px-3 py-3 sm:px-4">Repuesto</th>
                <th className="hidden px-4 py-3 md:table-cell">Gama</th>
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
                        OEM: {product.oemCode}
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
                        {product.gama} · Costo {formatUsd(product.costUsd)} (+
                        {product.marginPercent}%)
                      </p>

                      {(product.hasDeterminantVariable ||
                        product.equivalences.length > 0) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {product.hasDeterminantVariable && (
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                              {product.determinantVariableName}:{' '}
                              {product.determinantVariableValue}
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
                        {product.gama}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3 text-right align-top tabular-nums md:table-cell">
                      <p className="font-medium text-slate-800">
                        {formatUsd(product.costUsd)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        +{product.marginPercent}%
                      </p>
                      {product.pricingMode === 'band' &&
                        product.bandMinPercent !== undefined &&
                        product.bandMaxPercent !== undefined && (
                          <p className="text-[10px] font-semibold text-[#0D9488]">
                            Banda {product.bandMinPercent}%–
                            {product.bandMaxPercent}%
                          </p>
                        )}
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
                      <div className="inline-flex items-center justify-end gap-2">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            product.isActive
                              ? 'bg-[#0D9488]/10 text-[#0D9488]'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {product.isActive ? 'Activo' : 'Inactivo'}
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              product.isKit
                                ? openEditKitModal(product)
                                : openEditModal(product)
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#7A1622] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#7A1622] hover:bg-[#7A1622]/5"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Editar</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}

              {paginatedProducts.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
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
                  ? `Editar Producto (${form.sku})`
                  : 'Crear Nuevo Producto o Kit'}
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

            <form onSubmit={handleSaveProduct} className="mt-4 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                >
                  {formError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Código del repuesto *
                  </span>
                  <input
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, sku: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Código OEM
                  </span>
                  <input
                    type="text"
                    value={form.oemCode}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, oemCode: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700">
                  Descripción estandarizada *
                </span>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">Marca</span>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, brand: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">Gama</span>
                  <select
                    value={form.gama}
                    onChange={(e) =>
                      setForm((prev) => ({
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
                    Categoría
                  </span>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, category: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  >
                    {EXPLICIT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Vehículos compatibles
                  </span>
                  <input
                    type="text"
                    value={form.compatibleVehicles}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        compatibleVehicles: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>
              </div>

              {/* Compatibilidad y Fuente Técnica */}
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Tipo de Compatibilidad
                  </span>
                  <select
                    value={form.compatibilityScope}
                    onChange={(e) => {
                      setFormError(null)
                      setForm((prev) => ({
                        ...prev,
                        compatibilityScope: e.target
                          .value as CompatibilityScope,
                      }))
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  >
                    <option value="specific">Específica verificada</option>
                    <option value="universal">Universal verificada</option>
                    <option value="pending">Pendiente de verificación</option>
                  </select>
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Fuente técnica{' '}
                    {(form.compatibilityScope === 'specific' ||
                      form.compatibilityScope === 'universal') && (
                      <span className="text-[#7A1622]">*</span>
                    )}
                  </span>
                  <input
                    type="text"
                    required={
                      form.compatibilityScope === 'specific' ||
                      form.compatibilityScope === 'universal'
                    }
                    value={form.technicalSource}
                    onChange={(e) => {
                      setFormError(null)
                      setForm((prev) => ({
                        ...prev,
                        technicalSource: e.target.value,
                      }))
                    }}
                    placeholder="Ej. Catálogo Bosch / OEM"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>
              </div>

              {/* Regla de Precio */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Regla de Precio
                  </span>
                  <select
                    value={form.pricingMode}
                    onChange={(e) => {
                      setFormError(null)
                      setForm((prev) => ({
                        ...prev,
                        pricingMode: e.target.value as PricingMode,
                      }))
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  >
                    <option value="fixed">Precio fijo</option>
                    <option value="cost_margin">Costo + Margen %</option>
                    <option value="band">Banda Piso / Techo</option>
                  </select>
                </label>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">
                      Costo USD
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.costUsd}
                      onChange={(e) => {
                        const nextCost = e.target.value
                        setForm((prev) => ({
                          ...prev,
                          costUsd: nextCost,
                          priceUsd:
                            prev.pricingMode === 'fixed'
                              ? prev.priceUsd
                              : computePriceFromMargin(
                                  nextCost,
                                  prev.marginPercent,
                                ),
                          marginPercent:
                            prev.pricingMode === 'fixed'
                              ? computeMarginFromPrice(nextCost, prev.priceUsd)
                              : prev.marginPercent,
                        }))
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">
                      {form.pricingMode === 'band'
                        ? 'Tarifa Pública (%)'
                        : 'Margen (%)'}
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      disabled={form.pricingMode === 'fixed'}
                      value={form.marginPercent}
                      onChange={(e) => {
                        const nextMargin = Number(e.target.value) || 0
                        setFormError(null)
                        setForm((prev) => ({
                          ...prev,
                          marginPercent: nextMargin,
                          priceUsd: computePriceFromMargin(
                            prev.costUsd,
                            nextMargin,
                          ),
                        }))
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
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
                      value={form.priceUsd}
                      onChange={(e) => {
                        const nextPrice = e.target.value
                        setFormError(null)
                        setForm((prev) => ({
                          ...prev,
                          priceUsd: nextPrice,
                          marginPercent: computeMarginFromPrice(
                            prev.costUsd,
                            nextPrice,
                          ),
                        }))
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-[#7A1622] focus:outline-none"
                    />
                  </label>
                </div>

                {form.pricingMode === 'band' && (
                  <div className="space-y-2 rounded-lg border border-[#0D9488]/30 bg-white p-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block space-y-1 text-xs">
                        <span className="font-semibold text-slate-700">
                          Piso (%)
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          value={form.bandMinPercent}
                          onChange={(e) => {
                            setFormError(null)
                            setForm((prev) => ({
                              ...prev,
                              bandMinPercent: Number(e.target.value) || 0,
                            }))
                          }}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0D9488] focus:outline-none"
                        />
                      </label>

                      <label className="block space-y-1 text-xs">
                        <span className="font-semibold text-slate-700">
                          Techo (%)
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          value={form.bandMaxPercent}
                          onChange={(e) => {
                            setFormError(null)
                            setForm((prev) => ({
                              ...prev,
                              bandMaxPercent: Number(e.target.value) || 0,
                            }))
                          }}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0D9488] focus:outline-none"
                        />
                      </label>
                    </div>

                    {(() => {
                      const floorUsd = computePriceFromMargin(
                        form.costUsd,
                        form.bandMinPercent,
                      )
                      const ceilUsd = computePriceFromMargin(
                        form.costUsd,
                        form.bandMaxPercent,
                      )
                      const floorVes = convertUsdToVes(floorUsd, bcvRate.rate)
                      const ceilVes = convertUsdToVes(ceilUsd, bcvRate.rate)
                      return (
                        <p className="text-[11px] font-medium text-[#0D9488] tabular-nums">
                          Rango resultante:{' '}
                          <strong>
                            {formatUsd(floorUsd)} – {formatUsd(ceilUsd)}
                          </strong>{' '}
                          ({formatVes(floorVes)} – {formatVes(ceilVes)})
                        </p>
                      )
                    })()}
                  </div>
                )}
              </div>

              {/* Especificación Técnica Clave */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={form.hasDeterminantVariable}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        hasDeterminantVariable: e.target.checked,
                      }))
                    }
                    className="rounded border-slate-300 text-[#7A1622]"
                  />
                  <span>
                    Especificación Técnica Clave (ej. diámetro de disco, lado de
                    montaje, motorización)
                  </span>
                </label>

                {form.hasDeterminantVariable && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={form.determinantVariableName}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          determinantVariableName: e.target.value,
                        }))
                      }
                      placeholder="Nombre (ej. Diámetro de disco)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7A1622] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={form.determinantVariableValue}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          determinantVariableValue: e.target.value,
                        }))
                      }
                      placeholder="Valor (ej. 275 mm con ABS)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7A1622] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Gestor de Equivalencias */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-semibold text-slate-800">
                  Repuestos Equivalentes y Reemplazos Compatibles
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newEqSku}
                    onChange={(e) => setNewEqSku(e.target.value)}
                    placeholder="Código equivalente"
                    className="min-w-[130px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    value={newEqBrand}
                    onChange={(e) => setNewEqBrand(e.target.value)}
                    placeholder="Marca"
                    className="min-w-[110px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <select
                    value={newEqType}
                    onChange={(e) =>
                      setNewEqType(e.target.value as EquivalenceType)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    <option value="Directo">Directo</option>
                    <option value="Condicionado">Condicionado</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddEquivalence}
                    className="rounded-lg border border-[#0D9488] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-[#0D9488]/10"
                  >
                    Vincular
                  </button>
                </div>

                {form.equivalences.length > 0 && (
                  <ul className="space-y-1 pt-1">
                    {form.equivalences.map((eq, index) => (
                      <li
                        key={`${eq.sku}-${index}`}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <span>
                          <strong className="font-mono">{eq.sku}</strong> ·{' '}
                          {eq.brand} ({eq.type})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveEquivalence(index)}
                          aria-label="Eliminar equivalencia"
                          className="text-slate-400 hover:text-[#7A1622]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-4">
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
                    className="rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B]"
                  >
                    {editingId ? 'Guardar Cambios' : 'Crear Producto'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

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
