import { CheckCircle2, Plus, X } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  getBackendProduct,
  type BackendCar,
  type BackendEngine,
  type BackendManufacturer,
  type BackendProduct,
  type BackendProductCategory,
  type BackendTechnicalSource,
  type BackendUnitMeasure,
} from '../../common/api/domains/catalog-api'
import { toHomologatedAppError } from '../../common/api/graphql-client'
import { HomologatedErrorAlert } from '../../common/components/homologated-error-alert'
import type { AppError } from '../../common/types/operational'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import {
  computePriceFromMargin,
  createEmptyFormState,
  createEmptyKitFormState,
  formatAuditDate,
  hasAlphabeticChars,
  productToFormState,
  sanitizeText,
  type KitComponentDraft,
  type KitFormState,
  type ProductFormState,
} from '../components/catalog/catalog-constants'
import { CatalogDetailModal } from '../components/catalog/catalog-detail-modal'
import { CatalogKitModal } from '../components/catalog/catalog-kit-modal'
import { CatalogProductModal } from '../components/catalog/catalog-product-modal'
import { CatalogSearchBar } from '../components/catalog/catalog-search-bar'
import { CatalogTable } from '../components/catalog/catalog-table'
import { useCatalogFilters } from '../hooks/use-catalog-filters'
import type { CatalogProduct } from '../types/operations'
import {
  loadCatalogBootstrap,
  mapBackendProductToCatalog,
  saveBackendCatalogProduct,
  updateBackendCompatibility,
} from '../services/catalog-service'
import { inferProductCategory } from '../utils/vehicle-filters'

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
  const [backendManufacturers, setBackendManufacturers] = useState<
    BackendManufacturer[]
  >([])
  const [manufacturerQuery, setManufacturerQuery] = useState('')
  const [manufacturerDropdownOpen, setManufacturerDropdownOpen] =
    useState(false)
  const [isCreatingManufacturer, setIsCreatingManufacturer] = useState(false)
  const [categoryQuery, setCategoryQuery] = useState('')
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false)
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
      setBackendManufacturers(data.manufacturers)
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
        setBackendManufacturers(data.manufacturers)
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

  const canManageCatalog =
    user?.role === 'GESTOR_CATALOGO' || user?.role === 'ADMIN_SISTEMA'

  const {
    searchTerm,
    setSearchTerm,
    compatibilityFilter,
    setCompatibilityFilter,
    brandFilter,
    modelFilter,
    yearFilter,
    engineFilter,
    setEngineFilter,
    categoryFilter,
    setCategoryFilter,
    specFilter,
    setSpecFilter,
    stockStatusFilter,
    setStockStatusFilter,
    onlyDeterminant,
    setOnlyDeterminant,
    filtersOpen,
    setFiltersOpen,
    searchSuggestionsOpen,
    setSearchSuggestionsOpen,
    pageSize,
    setPageSize,
    setCurrentPage,
    brandOptions,
    modelOptions,
    yearOptions,
    engineOptions,
    categoryOptions,
    specOptions,
    activeFilterCount,
    hasActiveFilters,
    handleClearAllFilters,
    handleBrandChange,
    handleModelChange,
    handleYearChange,
    totalCatalogCount,
    totalPages,
    safeCurrentPage,
    paginatedProducts,
    showingFrom,
    showingTo,
  } = useCatalogFilters({
    products,
    rawProductsMap,
    backendCars,
    backendEngines,
    backendCategories,
  })

  const searchBarWrapperRef = useRef<HTMLDivElement>(null)
  const [topbarHeight, setTopbarHeight] = useState(64)
  const [searchBarHeight, setSearchBarHeight] = useState(82)

  useEffect(() => {
    const searchEl = searchBarWrapperRef.current
    const headerEl = document.querySelector('header')
    const updateHeights = () => {
      if (headerEl) {
        setTopbarHeight(headerEl.getBoundingClientRect().height)
      }
      if (searchEl) {
        setSearchBarHeight(searchEl.getBoundingClientRect().height)
      }
    }
    updateHeights()
    if (typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(updateHeights)
    if (headerEl) {
      observer.observe(headerEl)
    }
    if (searchEl) {
      observer.observe(searchEl)
    }
    return () => observer.disconnect()
  }, [])
  const [showEquivalencesAccordion, setShowEquivalencesAccordion] =
    useState(false)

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
  const [auditNoticeClosing, setAuditNoticeClosing] = useState(false)
  const auditDismissTimerRef = useRef<number | null>(null)
  const [copiedField, setCopiedField] = useState<'sku' | 'oem' | null>(null)

  const handleCopyCode = (field: 'sku' | 'oem', value: string) => {
    if (!value) {
      return
    }
    void navigator.clipboard?.writeText(value)
    setCopiedField(field)
    window.setTimeout(() => {
      setCopiedField((prev) => (prev === field ? null : prev))
    }, 1800)
  }

  const dismissAuditNotice = useCallback(() => {
    if (auditDismissTimerRef.current !== null) {
      window.clearTimeout(auditDismissTimerRef.current)
    }
    setAuditNoticeClosing(true)
    auditDismissTimerRef.current = window.setTimeout(() => {
      setAuditNotice(null)
      setAuditNoticeClosing(false)
      auditDismissTimerRef.current = null
    }, 300)
  }, [])

  useEffect(() => {
    if (!auditNotice) {
      return
    }
    setAuditNoticeClosing(false)
    const closeTimer = window.setTimeout(() => {
      setAuditNoticeClosing(true)
    }, 5000)
    const removeTimer = window.setTimeout(() => {
      setAuditNotice(null)
      setAuditNoticeClosing(false)
    }, 5300)
    return () => {
      window.clearTimeout(closeTimer)
      window.clearTimeout(removeTimer)
      if (auditDismissTimerRef.current !== null) {
        window.clearTimeout(auditDismissTimerRef.current)
        auditDismissTimerRef.current = null
      }
    }
  }, [auditNotice])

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
    setManufacturerQuery('')
    setManufacturerDropdownOpen(false)
    setCategoryQuery('')
    setCategoryDropdownOpen(false)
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
    if (!canManageCatalog || !kitForm.sku.trim() || !kitForm.name.trim()) {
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
        {
          alternateCode: normalizedAlt,
          brandReference: '',
          technicalSourceId: draftAltSourceId,
        },
        ...prev.newAlternateCodes,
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
    if (!canManageCatalog) {
      return
    }

    const cleanSku = sanitizeText(form.sku).toUpperCase()
    const cleanOem = sanitizeText(form.oemCode).toUpperCase()
    const cleanName = sanitizeText(form.name)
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
    if (!form.manufacturerId) {
      nextErrors.manufacturerId = 'Selecciona o crea un fabricante.'
    }
    if (
      backendCategories.length > 0 &&
      !form.categoryId &&
      !sanitizeText(form.category)
    ) {
      nextErrors.categoryId = 'Selecciona o escribe una categoría.'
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
          manufacturerId: form.manufacturerId,
          costUsd: costNum.toFixed(2),
          priceUsd: priceNum.toFixed(2),
          isActive: form.isActive,
          compatibilityScope: form.compatibilityScope,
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
          ? `Repuesto actualizado: ${result.mapped.name} (${result.mapped.sku})`
          : `Repuesto creado: ${result.mapped.name} (${result.mapped.sku})`,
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
    <div className="w-full space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Catálogo de Repuestos
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Gestión de precios, márgenes, especificaciones técnicas y
            equivalencias cruzadas.
          </p>
        </div>

        {canManageCatalog ? (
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
          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600">
            Modo solo lectura (RBAC)
          </span>
        )}
      </div>

      {!loadingCatalog && backendProducts === null && (
        <div
          role="status"
          className="rounded-lg border border-amber-400 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950"
        >
          <strong>Respaldo local activo:</strong> no se recibieron datos del
          servidor. Las altas o ediciones mostradas bajo este aviso{' '}
          <strong>no validan persistencia en backend</strong>.
        </div>
      )}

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
        <div
          key={auditNotice}
          role="status"
          className="fixed bottom-16 right-4 z-40 max-w-md overflow-hidden rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-semibold text-emerald-900 shadow-md"
          style={{
            animation: auditNoticeClosing
              ? 'karsys-toast-out 300ms ease-in forwards'
              : 'karsys-toast-in 320ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
          }}
        >
          <style>
            {
              '@keyframes karsys-toast-shrink { from { width: 100%; } to { width: 0%; } } @keyframes karsys-toast-in { from { transform: translateX(calc(100% + 1.5rem)); opacity: 0; } to { transform: translateX(0); opacity: 1; } } @keyframes karsys-toast-out { from { transform: translateX(0); opacity: 1; } to { transform: translateX(calc(100% + 1.5rem)); opacity: 0; } }'
            }
          </style>
          <div className="relative flex items-center gap-3 overflow-hidden px-4 py-3">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="flex-1">{auditNotice}</span>
            <button
              type="button"
              onClick={dismissAuditNotice}
              aria-label="Cerrar notificación"
              className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-950"
            >
              <X className="h-4 w-4" />
            </button>
            <div
              aria-hidden="true"
              className="absolute bottom-0 left-0 h-1 bg-emerald-500"
              style={{ animation: 'karsys-toast-shrink 5000ms linear forwards' }}
            />
          </div>
        </div>
      )}

      {/* Contenedor unificado sin space-y-* entre buscador sticky y tabla */}
      <div className="space-y-0">
        <CatalogSearchBar
          wrapperRef={searchBarWrapperRef}
          topbarHeight={topbarHeight}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          searchSuggestionsOpen={searchSuggestionsOpen}
          setSearchSuggestionsOpen={setSearchSuggestionsOpen}
          filtersOpen={filtersOpen}
          setFiltersOpen={setFiltersOpen}
          activeFilterCount={activeFilterCount}
          hasActiveFilters={hasActiveFilters}
          brandFilter={brandFilter}
          modelFilter={modelFilter}
          yearFilter={yearFilter}
          engineFilter={engineFilter}
          setEngineFilter={setEngineFilter}
          categoryFilter={categoryFilter}
          setCategoryFilter={setCategoryFilter}
          specFilter={specFilter}
          setSpecFilter={setSpecFilter}
          compatibilityFilter={compatibilityFilter}
          setCompatibilityFilter={setCompatibilityFilter}
          stockStatusFilter={stockStatusFilter}
          setStockStatusFilter={setStockStatusFilter}
          onlyDeterminant={onlyDeterminant}
          setOnlyDeterminant={setOnlyDeterminant}
          setCurrentPage={setCurrentPage}
          brandOptions={brandOptions}
          modelOptions={modelOptions}
          yearOptions={yearOptions}
          engineOptions={engineOptions}
          categoryOptions={categoryOptions}
          specOptions={specOptions}
          onBrandChange={handleBrandChange}
          onModelChange={handleModelChange}
          onYearChange={handleYearChange}
          onClearAllFilters={handleClearAllFilters}
        />

        <CatalogTable
          paginatedProducts={paginatedProducts}
          rawProductsMap={rawProductsMap}
          bcvRateValue={bcvRate.rate}
          currencyMode={currencyMode}
          canManageCatalog={canManageCatalog}
          filtersOpen={filtersOpen}
          stickyTheadTop={topbarHeight + searchBarHeight}
          showingFrom={showingFrom}
          showingTo={showingTo}
          totalCatalogCount={totalCatalogCount}
          pageSize={pageSize}
          setPageSize={setPageSize}
          safeCurrentPage={safeCurrentPage}
          totalPages={totalPages}
          setCurrentPage={setCurrentPage}
          onViewDetail={(product) => void openDetailModal(product)}
          onEditProduct={(product) =>
            product.isKit
              ? openEditKitModal(product)
              : void openEditModal(product)
          }
        />
      </div>

      <CatalogProductModal
        isOpen={modalOpen}
        editingId={editingId}
        form={form}
        setForm={setForm}
        rawProduct={editingId ? rawProductsMap[editingId] : undefined}
        products={products}
        accessToken={accessToken}
        bcvRateValue={bcvRate.rate}
        backendManufacturers={backendManufacturers}
        setBackendManufacturers={setBackendManufacturers}
        manufacturerQuery={manufacturerQuery}
        setManufacturerQuery={setManufacturerQuery}
        manufacturerDropdownOpen={manufacturerDropdownOpen}
        setManufacturerDropdownOpen={setManufacturerDropdownOpen}
        isCreatingManufacturer={isCreatingManufacturer}
        setIsCreatingManufacturer={setIsCreatingManufacturer}
        backendCategories={backendCategories}
        categoryQuery={categoryQuery}
        setCategoryQuery={setCategoryQuery}
        categoryDropdownOpen={categoryDropdownOpen}
        setCategoryDropdownOpen={setCategoryDropdownOpen}
        selectedBackendCategory={selectedBackendCategory}
        backendUnitMeasures={backendUnitMeasures}
        backendTechnicalSources={backendTechnicalSources}
        backendCars={backendCars}
        backendEngines={backendEngines}
        compatBrands={compatBrands}
        compatModels={compatModels}
        compatCarsForSelection={compatCarsForSelection}
        equivalenceProductLookup={equivalenceProductLookup}
        fieldErrors={fieldErrors}
        clearFieldError={clearFieldError}
        getFieldBorderClass={getFieldBorderClass}
        modalError={modalError}
        setModalError={setModalError}
        isSaving={isSaving}
        showEquivalencesAccordion={showEquivalencesAccordion}
        setShowEquivalencesAccordion={setShowEquivalencesAccordion}
        draftAltCode={draftAltCode}
        setDraftAltCode={setDraftAltCode}
        draftAltSourceId={draftAltSourceId}
        setDraftAltSourceId={setDraftAltSourceId}
        onAddAlternateCode={handleAddAlternateCode}
        onRemoveDraftAlternateCode={handleRemoveDraftAlternateCode}
        editingCompatId={editingCompatId}
        setEditingCompatId={setEditingCompatId}
        editCompatSourceId={editCompatSourceId}
        setEditCompatSourceId={setEditCompatSourceId}
        editCompatDeterminantValue={editCompatDeterminantValue}
        setEditCompatDeterminantValue={setEditCompatDeterminantValue}
        editCompatNotes={editCompatNotes}
        setEditCompatNotes={setEditCompatNotes}
        isUpdatingCompat={isUpdatingCompat}
        compatAuditSummary={compatAuditSummary}
        onStartEditCompatibility={startEditCompatibility}
        onSaveCompatibilityEdit={handleSaveCompatibilityEdit}
        compatBrandId={compatBrandId}
        setCompatBrandId={setCompatBrandId}
        compatModelId={compatModelId}
        setCompatModelId={setCompatModelId}
        compatCarId={compatCarId}
        setCompatCarId={setCompatCarId}
        compatEngineId={compatEngineId}
        setCompatEngineId={setCompatEngineId}
        compatSourceId={compatSourceId}
        setCompatSourceId={setCompatSourceId}
        compatDeterminantValue={compatDeterminantValue}
        setCompatDeterminantValue={setCompatDeterminantValue}
        compatNotes={compatNotes}
        setCompatNotes={setCompatNotes}
        onAddCompatibility={handleAddCompatibility}
        onRemoveDraftCompatibility={handleRemoveDraftCompatibility}
        draftEqProductId={draftEqProductId}
        setDraftEqProductId={setDraftEqProductId}
        draftEqSourceId={draftEqSourceId}
        setDraftEqSourceId={setDraftEqSourceId}
        draftEqBidirectional={draftEqBidirectional}
        setDraftEqBidirectional={setDraftEqBidirectional}
        draftEqNotes={draftEqNotes}
        setDraftEqNotes={setDraftEqNotes}
        onAddRealEquivalence={handleAddRealEquivalence}
        onRemoveDraftEquivalence={handleRemoveDraftEquivalence}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveProduct}
      />

      <CatalogDetailModal
        detailProduct={detailProduct}
        raw={detailProduct ? rawProductsMap[detailProduct.id] : undefined}
        bcvRateValue={bcvRate.rate}
        canManageCatalog={canManageCatalog}
        copiedField={copiedField}
        onCopyCode={handleCopyCode}
        onClose={() => setDetailProduct(null)}
        onEditProduct={(target) => {
          setDetailProduct(null)
          if (target.isKit) {
            openEditKitModal(target)
          } else {
            void openEditModal(target)
          }
        }}
      />

      <CatalogKitModal
        isOpen={kitModalOpen}
        editingId={editingId}
        kitForm={kitForm}
        setKitForm={setKitForm}
        kitItems={kitItems}
        kitError={kitError}
        individualPartOptions={individualPartOptions}
        accumulatedKitCostUsd={accumulatedKitCostUsd}
        onClose={() => setKitModalOpen(false)}
        onSubmit={handleSaveKit}
        onAddComponent={handleAddKitComponent}
        onUpdateComponentQty={handleUpdateKitComponentQty}
        onRemoveComponent={handleRemoveKitComponent}
      />
    </div>
  )
}
