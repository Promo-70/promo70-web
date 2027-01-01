import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  createSupplierPartner,
  fetchPurchaseOrderByPublicId,
  fetchPurchaseOrders,
  fetchRepositionSuggestions,
  fetchSuppliers,
  type BackendPurchaseOrderDetail,
  type BackendPurchaseOrderSummary,
  type BackendPurchaseStatus,
  type BackendRepositionSuggestion,
  type BackendSupplier,
} from '../../common/api/domains/purchasing-api'
import {
  GraphQLRequestError,
  toHomologatedAppError,
} from '../../common/api/graphql-client'
import {
  convertUsdToVes,
  formatUsd,
  formatVes,
} from '../../common/utils/currency'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { PurchaseOrderReviewSection } from '../components/purchasing/purchase-order-review-section'

type PurchasesTab = 'ORDENES' | 'SUGERENCIAS' | 'PROVEEDORES'
type PoStatusFilter = 'ALL' | BackendPurchaseStatus
type PageSizeOption = 10 | 20 | 50

interface PurchasesLocationState {
  createdOrderPublicId?: string
  createdOrderNumber?: string
}

const CACHE_TTL_MS = 60_000

const STATUS_BADGE_MAP: Record<
  BackendPurchaseStatus,
  { label: string; className: string }
> = {
  DRAFT: { label: 'Borrador', className: 'bg-slate-100 text-slate-700' },
  PENDING_APPROVAL: {
    label: 'Pendiente de aprobación',
    className: 'bg-amber-100 text-amber-800',
  },
  APPROVED: {
    label: 'Aprobada',
    className: 'bg-[#0D9488]/15 text-[#0D9488]',
  },
  REJECTED: { label: 'Rechazada', className: 'bg-red-100 text-red-700' },
  PARTIALLY_RECEIVED: {
    label: 'Parcial',
    className: 'bg-sky-100 text-sky-800',
  },
  RECEIVED: {
    label: 'Recibida',
    className: 'bg-emerald-100 text-emerald-800',
  },
  CANCELLED: { label: 'Cancelada', className: 'bg-slate-200 text-slate-600' },
}

function formatDateShort(isoString: string): string {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) {
    return isoString
  }
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

/**
 * Pantalla de Compras, Sugerencias de Reposición y Proveedores (/admin/inventario/compras).
 */
export function PurchasesPage() {
  const { accessToken, bcvRate } = useBackofficeAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const locationState = (location.state ?? null) as PurchasesLocationState | null

  const [activeTab, setActiveTab] = useState<PurchasesTab>('ORDENES')
  const [notice, setNotice] = useState<string | null>(null)
  const [noticeClosing, setNoticeClosing] = useState(false)
  const noticeTimerRef = useRef<number | null>(null)

  const showSuccessToast = useCallback((message: string) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current)
    }
    setNotice(message)
    setNoticeClosing(false)
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeClosing(true)
      noticeTimerRef.current = window.setTimeout(() => {
        setNotice(null)
        setNoticeClosing(false)
        noticeTimerRef.current = null
      }, 300)
    }, 5000)
  }, [])

  const closeSuccessToast = useCallback(() => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current)
      noticeTimerRef.current = null
    }
    setNoticeClosing(true)
    window.setTimeout(() => {
      setNotice(null)
      setNoticeClosing(false)
    }, 300)
  }, [])

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current)
      }
    }
  }, [])

  // Caché breve en memoria por pestaña para evitar peticiones redundantes
  const fetchedAtRef = useRef<Partial<Record<PurchasesTab, number>>>({})

  // Estado: Órdenes de Compra
  const [orders, setOrders] = useState<BackendPurchaseOrderSummary[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState<string | null>(null)
  const [poSearch, setPoSearch] = useState('')
  const [poStatusFilter, setPoStatusFilter] = useState<PoStatusFilter>('ALL')
  const [poPage, setPoPage] = useState(1)
  const [poPageSize, setPoPageSize] = useState<PageSizeOption>(10)

  // Estado: Sugerencias de Reposición
  const [suggestions, setSuggestions] = useState<BackendRepositionSuggestion[]>(
    [],
  )
  const [suggestionsLoading, setSuggestionsLoading] = useState(false)
  const [suggestionsError, setSuggestionsError] = useState<string | null>(null)
  const [editedQtyBySku, setEditedQtyBySku] = useState<Record<string, string>>(
    {},
  )
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([])

  // Estado: Proveedores (listado + modal de alta real createPartner)
  const [suppliers, setSuppliers] = useState<BackendSupplier[]>([])
  const [suppliersLoading, setSuppliersLoading] = useState(false)
  const [suppliersError, setSuppliersError] = useState<string | null>(null)
  const [supplierSearch, setSupplierSearch] = useState('')
  const [supplierPage, setSupplierPage] = useState(1)
  const [supplierPageSize, setSupplierPageSize] = useState<PageSizeOption>(10)
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false)
  const [supplierFormName, setSupplierFormName] = useState('')
  const [supplierFormTaxId, setSupplierFormTaxId] = useState('')
  const [supplierFormPhone, setSupplierFormPhone] = useState('')
  const [supplierFormEmail, setSupplierFormEmail] = useState('')
  const [supplierFormAddress, setSupplierFormAddress] = useState('')
  const [supplierFormLeadTime, setSupplierFormLeadTime] = useState('')
  const [supplierFormConditions, setSupplierFormConditions] = useState('')
  const [supplierFormError, setSupplierFormError] = useState<string | null>(null)
  const [supplierFieldErrors, setSupplierFieldErrors] = useState<
    Record<string, string>
  >({})
  const [supplierFormSubmitting, setSupplierFormSubmitting] = useState(false)

  // Modal de detalle de OC
  const [detailOrder, setDetailOrder] =
    useState<BackendPurchaseOrderDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)

  const loadOrders = useCallback(
    async (force = false, signal?: AbortSignal) => {
      if (!accessToken) {
        setOrdersError('Inicia sesión para consultar las órdenes de compra.')
        return
      }
      const lastFetched = fetchedAtRef.current.ORDENES ?? 0
      if (!force && Date.now() - lastFetched < CACHE_TTL_MS) {
        return
      }
      setOrdersLoading(true)
      setOrdersError(null)
      try {
        const result = await fetchPurchaseOrders({
          accessToken,
          take: 100,
          signal,
        })
        if (signal?.aborted) {
          return
        }
        setOrders(result)
        fetchedAtRef.current.ORDENES = Date.now()
      } catch (error: unknown) {
        if (signal?.aborted) {
          return
        }
        setOrdersError(
          toHomologatedAppError(
            error,
            'No se pudieron cargar las órdenes de compra.',
          ).message,
        )
      } finally {
        if (!signal?.aborted) {
          setOrdersLoading(false)
        }
      }
    },
    [accessToken],
  )

  const loadSuggestions = useCallback(
    async (force = false, signal?: AbortSignal) => {
      if (!accessToken) {
        setSuggestionsError(
          'Inicia sesión para consultar las sugerencias de reposición.',
        )
        return
      }
      const lastFetched = fetchedAtRef.current.SUGERENCIAS ?? 0
      if (!force && Date.now() - lastFetched < CACHE_TTL_MS) {
        return
      }
      setSuggestionsLoading(true)
      setSuggestionsError(null)
      try {
        const result = await fetchRepositionSuggestions({
          accessToken,
          take: 100,
          signal,
        })
        if (signal?.aborted) {
          return
        }
        setSuggestions(result)
        fetchedAtRef.current.SUGERENCIAS = Date.now()
      } catch (error: unknown) {
        if (signal?.aborted) {
          return
        }
        setSuggestionsError(
          toHomologatedAppError(
            error,
            'No se pudieron cargar las sugerencias de reposición.',
          ).message,
        )
      } finally {
        if (!signal?.aborted) {
          setSuggestionsLoading(false)
        }
      }
    },
    [accessToken],
  )

  const loadSuppliers = useCallback(
    async (force = false, signal?: AbortSignal) => {
      if (!accessToken) {
        setSuppliersError('Inicia sesión para consultar los proveedores.')
        return
      }
      const lastFetched = fetchedAtRef.current.PROVEEDORES ?? 0
      if (!force && Date.now() - lastFetched < CACHE_TTL_MS) {
        return
      }
      setSuppliersLoading(true)
      setSuppliersError(null)
      try {
        const result = await fetchSuppliers({
          accessToken,
          take: 100,
          signal,
        })
        if (signal?.aborted) {
          return
        }
        setSuppliers(result)
        fetchedAtRef.current.PROVEEDORES = Date.now()
      } catch (error: unknown) {
        if (signal?.aborted) {
          return
        }
        setSuppliersError(
          toHomologatedAppError(
            error,
            'No se pudieron cargar los proveedores.',
          ).message,
        )
      } finally {
        if (!signal?.aborted) {
          setSuppliersLoading(false)
        }
      }
    },
    [accessToken],
  )

  const pendingApprovalCount = useMemo(
    () => orders.filter((po) => po.status === 'PENDING_APPROVAL').length,
    [orders],
  )

  const handleOrderReviewed = useCallback(
    async (message: string) => {
      showSuccessToast(message)
      await loadOrders(true)
      if (detailOrder) {
        await openOrderDetail(detailOrder.publicId)
      }
    },
    [detailOrder, loadOrders],
  )

  const openOrderDetail = useCallback(
    async (publicId: string) => {
      if (!accessToken) {
        return
      }
      setIsDetailOpen(true)
      setDetailOrder(null)
      setDetailError(null)
      setDetailLoading(true)
      try {
        const detail = await fetchPurchaseOrderByPublicId({
          publicId,
          accessToken,
        })
        setDetailOrder(detail)
      } catch (error: unknown) {
        setDetailError(
          toHomologatedAppError(
            error,
            'No se pudo cargar el detalle de la orden.',
          ).message,
        )
      } finally {
        setDetailLoading(false)
      }
    },
    [accessToken],
  )

  // Carga perezosa por pestaña activa
  useEffect(() => {
    const controller = new AbortController()
    if (activeTab === 'ORDENES') {
      void loadOrders(false, controller.signal)
    } else if (activeTab === 'SUGERENCIAS') {
      void loadSuggestions(false, controller.signal)
      // Proveedores en paralelo solo para mostrar nombre del proveedor sugerido
      void loadSuppliers(false, controller.signal)
    } else {
      void loadSuppliers(false, controller.signal)
    }
    return () => {
      controller.abort()
    }
  }, [activeTab, loadOrders, loadSuggestions, loadSuppliers])

  // Si venimos de crear una orden en /admin/inventario/compras/nueva
  useEffect(() => {
    if (!locationState?.createdOrderPublicId) {
      return
    }
    showSuccessToast(
      locationState.createdOrderNumber
        ? `Orden de Compra ${locationState.createdOrderNumber} emitida y pendiente de aprobación.`
        : 'Orden de Compra emitida y pendiente de aprobación.',
    )
    fetchedAtRef.current.ORDENES = 0
    setActiveTab('ORDENES')
    void loadOrders(true)
    void openOrderDetail(locationState.createdOrderPublicId)
    navigate(location.pathname, { replace: true, state: null })
  }, [
    locationState,
    location.pathname,
    navigate,
    loadOrders,
    openOrderDetail,
    showSuccessToast,
  ])

  const supplierNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const sup of suppliers) {
      map.set(sup.id, sup.name)
    }
    return map
  }, [suppliers])

  // Filtrado y paginación de órdenes
  const paginatedOrders = useMemo(() => {
    const query = poSearch.trim().toLowerCase()
    const filtered = orders.filter((po) => {
      if (poStatusFilter !== 'ALL' && po.status !== poStatusFilter) {
        return false
      }
      if (
        query &&
        !`${po.orderNumber} ${po.supplier.name} ${po.supplier.taxId ?? ''}`
          .toLowerCase()
          .includes(query)
      ) {
        return false
      }
      return true
    })
    const totalCount = filtered.length
    const totalPages = Math.max(1, Math.ceil(totalCount / poPageSize))
    const currentPage = Math.min(poPage, totalPages)
    const start = (currentPage - 1) * poPageSize
    return {
      rows: filtered.slice(start, start + poPageSize),
      totalCount,
      totalPages,
      currentPage,
      startIdx: totalCount === 0 ? 0 : start + 1,
      endIdx: Math.min(start + poPageSize, totalCount),
    }
  }, [orders, poSearch, poStatusFilter, poPage, poPageSize])

  // Filtrado y paginación de proveedores
  const paginatedSuppliers = useMemo(() => {
    const query = supplierSearch.trim().toLowerCase()
    const filtered = suppliers.filter((sup) => {
      if (!query) {
        return true
      }
      return `${sup.name} ${sup.taxId ?? ''} ${sup.email ?? ''} ${sup.phone ?? ''}`
        .toLowerCase()
        .includes(query)
    })
    const totalCount = filtered.length
    const totalPages = Math.max(1, Math.ceil(totalCount / supplierPageSize))
    const currentPage = Math.min(supplierPage, totalPages)
    const start = (currentPage - 1) * supplierPageSize
    return {
      rows: filtered.slice(start, start + supplierPageSize),
      totalCount,
      totalPages,
      currentPage,
      startIdx: totalCount === 0 ? 0 : start + 1,
      endIdx: Math.min(start + supplierPageSize, totalCount),
    }
  }, [suppliers, supplierSearch, supplierPage, supplierPageSize])

  const allSuggestionsSelected =
    suggestions.length > 0 &&
    suggestions.every((s) => selectedProductIds.includes(s.productId))

  const toggleSelectAllSuggestions = () => {
    if (allSuggestionsSelected) {
      setSelectedProductIds([])
    } else {
      setSelectedProductIds(suggestions.map((s) => s.productId))
    }
  }

  const toggleSuggestion = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    )
  }

  const createOrderFromSuggestions = (
    items: ReadonlyArray<BackendRepositionSuggestion>,
  ) => {
    if (items.length === 0) {
      return
    }
    navigate('/admin/inventario/compras/nueva', {
      state: {
        preferredSupplierId: items[0].preferredSupplierId,
        lines: items.map((sug) => ({
          productPublicId: sug.productId,
          internalSku: sug.internalSku,
          productName: sug.productName,
          orderedQty: editedQtyBySku[sug.productId] ?? sug.suggestedQty,
        })),
      },
    })
  }

  const handleRefreshCurrentTab = () => {
    if (activeTab === 'ORDENES') {
      void loadOrders(true)
    } else if (activeTab === 'SUGERENCIAS') {
      void loadSuggestions(true)
      void loadSuppliers(true)
    } else {
      void loadSuppliers(true)
    }
  }

  const resetSupplierModal = () => {
    setSupplierFormName('')
    setSupplierFormTaxId('')
    setSupplierFormPhone('')
    setSupplierFormEmail('')
    setSupplierFormAddress('')
    setSupplierFormLeadTime('')
    setSupplierFormConditions('')
    setSupplierFormError(null)
    setSupplierFieldErrors({})
  }

  const clearSupplierFieldError = (field: string) => {
    setSupplierFieldErrors((prev) => {
      if (!(field in prev)) {
        return prev
      }
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const handleOpenSupplierModal = () => {
    resetSupplierModal()
    setIsSupplierModalOpen(true)
  }

  const handleCreateSupplier = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!accessToken) {
      setSupplierFormError('Tu sesión ha expirado. Inicia sesión nuevamente.')
      return
    }

    const nextErrors: Record<string, string> = {}
    const trimmedName = supplierFormName.trim()
    if (!trimmedName) {
      nextErrors.name = 'Este campo es obligatorio.'
    }

    const trimmedTaxId = supplierFormTaxId.trim()
    if (
      trimmedTaxId &&
      !/^([VEJGPvejgp]-?)?\d{6,9}(-?\d)?$/.test(trimmedTaxId)
    ) {
      nextErrors.taxId =
        'Formato inválido. Usa un RIF o cédula válido (ej. V-18456789 o J-12345678-9).'
    }

    const trimmedPhone = supplierFormPhone.trim()
    if (trimmedPhone) {
      const digitsOnly = trimmedPhone.replace(/\D/g, '')
      if (
        !/^[+0-9() -]+$/.test(trimmedPhone) ||
        digitsOnly.length < 7 ||
        digitsOnly.length > 15
      ) {
        nextErrors.phone =
          'Ingresa un número de teléfono válido (entre 7 y 15 dígitos).'
      }
    }

    const trimmedEmail = supplierFormEmail.trim()
    if (
      trimmedEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)
    ) {
      nextErrors.email =
        'Ingresa un correo electrónico válido (ej. nombre@correo.com).'
    }

    let leadTimeDays: number | undefined
    const rawLeadTime = supplierFormLeadTime.trim()
    if (rawLeadTime !== '') {
      const parsed = Number(rawLeadTime)
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 365) {
        nextErrors.supplierLeadTimeDays =
          'Debe ser un número entero entre 0 y 365 días.'
      } else {
        leadTimeDays = parsed
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setSupplierFieldErrors(nextErrors)
      setSupplierFormError(null)
      return
    }

    setSupplierFormError(null)
    setSupplierFieldErrors({})
    setSupplierFormSubmitting(true)
    try {
      const created = await createSupplierPartner({
        accessToken,
        input: {
          name: trimmedName,
          taxId: trimmedTaxId || null,
          phone: trimmedPhone || null,
          email: trimmedEmail || null,
          address: supplierFormAddress.trim() || null,
          supplierLeadTimeDays: leadTimeDays ?? null,
          supplierConditions: supplierFormConditions.trim() || null,
        },
      })
      setIsSupplierModalOpen(false)
      resetSupplierModal()
      fetchedAtRef.current.PROVEEDORES = 0
      await loadSuppliers(true)
      showSuccessToast(`Proveedor ${created.name} registrado correctamente.`)
    } catch (error: unknown) {
      if (error instanceof GraphQLRequestError) {
        const field = error.field
        if (field === 'taxId') {
          setSupplierFieldErrors({
            taxId:
              'Formato inválido. Usa un RIF o cédula válido (ej. V-18456789 o J-12345678-9).',
          })
          return
        }
        if (field === 'supplierLeadTimeDays') {
          setSupplierFieldErrors({
            supplierLeadTimeDays:
              'Debe ser un número entero entre 0 y 365 días.',
          })
          return
        }
        if (field === 'email') {
          setSupplierFieldErrors({
            email:
              'Ingresa un correo electrónico válido (ej. nombre@correo.com).',
          })
          return
        }
      }
      setSupplierFormError(
        toHomologatedAppError(
          error,
          'No se pudo registrar el proveedor. Verifica los datos e intenta nuevamente.',
        ).message,
      )
    } finally {
      setSupplierFormSubmitting(false)
    }
  }

  const handleRepeatOrder = (order: BackendPurchaseOrderDetail) => {
    setIsDetailOpen(false)
    navigate('/admin/inventario/compras/nueva', {
      state: {
        preferredSupplierId: order.supplier.id,
        preferredCurrencyId: order.currency.id,
        repeatOrderLines: order.purchaseLines.map((line) => ({
          productId: line.productId,
          fallbackSku: line.product?.internalSku,
          fallbackName: line.product?.name,
          orderedQty: line.orderedQty,
          unitCostUsd: line.unitCostUsd ?? '',
        })),
      },
    })
  }

  return (
    <div className="w-full space-y-5">
      {/* Cabecera unificada sobre canvas bg-slate-50 */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Compras, Reposición y Proveedores
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Seguimiento de órdenes de compra, sugerencias por punto de pedido y
            directorio de proveedores activos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/inventario/compras/nueva')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B]"
        >
          <Plus className="h-4 w-4" />
          <span>Nueva Orden de Compra</span>
        </button>
      </div>

      {/* Pestañas + Actualizar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Secciones de Compras"
          className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1"
        >
          {(
            [
              {
                id: 'ORDENES',
                label:
                  fetchedAtRef.current.ORDENES !== undefined
                    ? `Órdenes de Compra (${orders.length})`
                    : 'Órdenes de Compra',
              },
              {
                id: 'SUGERENCIAS',
                label:
                  fetchedAtRef.current.SUGERENCIAS !== undefined
                    ? `Sugerencias de Reposición (${suggestions.length})`
                    : 'Sugerencias de Reposición',
              },
              {
                id: 'PROVEEDORES',
                label:
                  fetchedAtRef.current.PROVEEDORES !== undefined
                    ? `Proveedores (${suppliers.length})`
                    : 'Proveedores',
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#7A1622] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={handleRefreshCurrentTab}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Actualizar</span>
        </button>
      </div>

      {notice &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className="no-print fixed bottom-5 right-5 z-[70] w-full max-w-sm overflow-hidden rounded-xl border border-emerald-200 bg-white shadow-xl"
            style={{
              animation: noticeClosing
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
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <p className="flex-1 text-xs font-medium text-slate-800">
                {notice}
              </p>
              <button
                type="button"
                onClick={closeSuccessToast}
                aria-label="Cerrar notificación"
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
              <div
                className="absolute bottom-0 left-0 h-1 bg-emerald-500"
                style={{
                  animation: 'karsys-toast-shrink 5000ms linear forwards',
                }}
              />
            </div>
          </div>,
          document.body,
        )}

      {/* Pestaña 1: Órdenes de Compra */}
      {activeTab === 'ORDENES' && (
        <section className="no-print flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              Historial de Órdenes de Compra
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative w-72">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={poSearch}
                  onChange={(e) => {
                    setPoSearch(e.target.value)
                    setPoPage(1)
                  }}
                  placeholder="Buscar orden o proveedor..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900"
                />
              </div>


              <select
                aria-label="Filtrar órdenes por estado"
                value={poStatusFilter}
                onChange={(e) => {
                  setPoStatusFilter(e.target.value as PoStatusFilter)
                  setPoPage(1)
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
              >
                <option value="ALL">Todos los estados</option>
                <option value="PENDING_APPROVAL">{pendingApprovalCount > 0 ? `Pendiente de aprobación (${pendingApprovalCount})` : 'Pendiente de aprobación'}</option>
                <option value="APPROVED">Aprobada</option>
                <option value="REJECTED">Rechazada</option>
                <option value="PARTIALLY_RECEIVED">Parcial</option>
                <option value="RECEIVED">Recibida</option>
                <option value="CANCELLED">Cancelada</option>
                <option value="DRAFT">Borrador</option>
              </select>
            </div>
          </div>

          {ordersLoading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#7A1622]" />
              <span>Cargando órdenes de compra...</span>
            </div>
          ) : ordersError ? (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{ordersError}</span>
            </div>
          ) : (
            <>
              <div className="max-h-[420px] overflow-y-auto rounded-xl border border-slate-100">
                <table className="w-full table-fixed divide-y divide-slate-200 text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="w-[14%] px-3 py-2.5">N° Orden</th>
                      <th className="w-[26%] px-3 py-2.5">Proveedor</th>
                      <th className="w-[10%] px-3 py-2.5">Fecha</th>
                      <th className="w-[18%] px-3 py-2.5">Estado</th>
                      <th className="w-[7%] px-2 py-2.5 text-right">Ítems</th>
                      <th className="w-[14%] px-3 py-2.5 text-right">
                        Total (USD / Bs.)
                      </th>
                      <th className="w-[11%] px-3 py-2.5 text-right">
                        Acción
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {paginatedOrders.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-8 text-center text-xs text-slate-500"
                        >
                          No hay órdenes de compra que coincidan con el filtro
                          actual.
                        </td>
                      </tr>
                    ) : (
                      paginatedOrders.rows.map((po) => {
                        const badge = STATUS_BADGE_MAP[po.status]
                        return (
                          <tr
                            key={po.publicId}
                            className="hover:bg-slate-50/70"
                          >
                            <td className="truncate px-3 py-2.5 font-mono font-bold text-[#7A1622]">
                              {po.orderNumber}
                            </td>
                            <td className="truncate px-3 py-2.5">
                              <p className="truncate font-medium text-slate-800">
                                {po.supplier.name}
                              </p>
                              {po.supplier.taxId && (
                                <p className="font-mono text-[10px] text-slate-500">
                                  {po.supplier.taxId}
                                </p>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-slate-500">
                              {formatDateShort(po.createdAt)}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </td>
                            <td className="px-2 py-2.5 text-right font-mono tabular-nums text-slate-700">
                              {po.purchaseLines.length}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <p className="font-mono font-bold tabular-nums text-slate-900">
                                {formatUsd(po.totalUsd)}
                              </p>
                              <p className="font-mono text-[10px] text-slate-500">
                                {formatVes(
                                  convertUsdToVes(po.totalUsd, bcvRate.rate),
                                )}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => void openOrderDetail(po.publicId)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#0D9488] hover:text-[#0D9488]"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Detalle</span>
                              </button>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <span>
                  Mostrando{' '}
                  <strong className="text-slate-900">
                    {paginatedOrders.startIdx}–{paginatedOrders.endIdx}
                  </strong>{' '}
                  de{' '}
                  <strong className="text-slate-900">
                    {paginatedOrders.totalCount}
                  </strong>
                </span>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-medium text-slate-500">
                      Mostrar:
                    </span>
                    {([10, 20, 50] as const).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          setPoPageSize(size)
                          setPoPage(1)
                        }}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          poPageSize === size
                            ? 'bg-[#7A1622] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={paginatedOrders.currentPage <= 1}
                      onClick={() => setPoPage(paginatedOrders.currentPage - 1)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Anterior
                    </button>
                    <span className="font-mono text-[11px] text-slate-500">
                      {paginatedOrders.currentPage}/{paginatedOrders.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={
                        paginatedOrders.currentPage >=
                        paginatedOrders.totalPages
                      }
                      onClick={() => setPoPage(paginatedOrders.currentPage + 1)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* Pestaña 2: Sugerencias de Reposición (fórmula determinista por punto de pedido) */}
      {activeTab === 'SUGERENCIAS' && (
        <section className="no-print space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Repuestos por debajo del punto de pedido
              </h2>
              <p className="text-xs text-slate-500">
                Cálculo según existencia disponible, órdenes pendientes y
                máximo configurado por almacén.
              </p>
            </div>

            <button
              type="button"
              disabled={selectedProductIds.length === 0}
              onClick={() =>
                createOrderFromSuggestions(
                  suggestions.filter((s) =>
                    selectedProductIds.includes(s.productId),
                  ),
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#61111B] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>
                Crear orden con seleccionados ({selectedProductIds.length})
              </span>
            </button>
          </div>

          {suggestionsLoading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#7A1622]" />
              <span>Cargando sugerencias de reposición...</span>
            </div>
          ) : suggestionsError ? (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{suggestionsError}</span>
            </div>
          ) : (
            <div className="max-h-[420px] overflow-y-auto rounded-xl border border-slate-100">
              <table className="w-full table-fixed divide-y divide-slate-200 text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="w-[5%] px-2 py-2.5 text-center">
                      <input
                        type="checkbox"
                        aria-label="Seleccionar todas las sugerencias"
                        checked={allSuggestionsSelected}
                        onChange={toggleSelectAllSuggestions}
                        className="h-3.5 w-3.5 rounded border-slate-300 accent-[#7A1622]"
                      />
                    </th>
                    <th className="w-[31%] px-3 py-2.5">Repuesto</th>
                    <th className="w-[10%] px-2 py-2.5 text-right">Disp.</th>
                    <th className="w-[10%] px-2 py-2.5 text-right">Pend.</th>
                    <th className="w-[12%] px-2 py-2.5 text-right">
                      Mín. / Máx.
                    </th>
                    <th className="w-[14%] px-3 py-2.5">Proveedor pref.</th>
                    <th className="w-[10%] px-2 py-2.5 text-right">
                      Sugerida
                    </th>
                    <th className="w-[8%] px-2 py-2.5 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {suggestions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        No hay repuestos por debajo del punto de pedido en este
                        momento.
                      </td>
                    </tr>
                  ) : (
                    suggestions.map((sug) => {
                      const checked = selectedProductIds.includes(sug.productId)
                      const supplierName = sug.preferredSupplierId
                        ? (supplierNameById.get(sug.preferredSupplierId) ??
                          `Proveedor #${sug.preferredSupplierId}`)
                        : 'Sin asignar'
                      return (
                        <tr
                          key={`${sug.productId}-${sug.warehouseId}`}
                          className={`hover:bg-slate-50/70 ${
                            checked ? 'bg-[#7A1622]/[0.03]' : ''
                          }`}
                        >
                          <td className="px-2 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSuggestion(sug.productId)}
                              aria-label={`Seleccionar ${sug.internalSku}`}
                              className="h-3.5 w-3.5 rounded border-slate-300 accent-[#7A1622]"
                            />
                          </td>
                          <td className="truncate px-3 py-2.5">
                            <span className="font-mono font-bold text-[#7A1622]">
                              {sug.internalSku}
                            </span>
                            <p className="truncate font-medium text-slate-900">
                              {sug.productName}
                            </p>
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono font-bold tabular-nums text-red-700">
                            {sug.available}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono tabular-nums text-slate-600">
                            {sug.pending}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono tabular-nums text-slate-600">
                            {sug.minQty} / {sug.maxQty}
                          </td>
                          <td className="truncate px-3 py-2.5 text-slate-700">
                            {supplierName}
                          </td>
                          <td className="px-2 py-2.5 text-right">
                            <input
                              type="number"
                              min="0.001"
                              step="any"
                              aria-label={`Cantidad sugerida para ${sug.internalSku}`}
                              value={
                                editedQtyBySku[sug.productId] ??
                                sug.suggestedQty
                              }
                              onChange={(e) =>
                                setEditedQtyBySku((prev) => ({
                                  ...prev,
                                  [sug.productId]: e.target.value,
                                }))
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono font-semibold tabular-nums text-slate-900"
                            />
                          </td>
                          <td className="px-2 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => createOrderFromSuggestions([sug])}
                              className="rounded-lg border border-[#0D9488] bg-white px-2 py-1 text-[11px] font-semibold text-[#0D9488] transition-colors hover:bg-[#0D9488]/10"
                            >
                              Ordenar
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Pestaña 3: Proveedores */}
      {activeTab === 'PROVEEDORES' && (
        <section className="no-print flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              Directorio de Proveedores Activos ({paginatedSuppliers.totalCount}
              )
            </h2>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative w-64">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={supplierSearch}
                  onChange={(e) => {
                    setSupplierSearch(e.target.value)
                    setSupplierPage(1)
                  }}
                  placeholder="Buscar por nombre, RIF o contacto..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900"
                />
              </div>

              <button
                type="button"
                onClick={handleOpenSupplierModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#61111B]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Nuevo Proveedor</span>
              </button>
            </div>
          </div>

          {suppliersLoading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#7A1622]" />
              <span>Cargando proveedores...</span>
            </div>
          ) : suppliersError ? (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{suppliersError}</span>
            </div>
          ) : (
            <>
              <div className="max-h-[420px] overflow-y-auto rounded-xl border border-slate-100">
                <table className="w-full table-fixed divide-y divide-slate-200 text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="w-[28%] px-3 py-2.5">
                        Razón Social y RIF
                      </th>
                      <th className="w-[24%] px-3 py-2.5">Contacto</th>
                      <th className="w-[14%] px-3 py-2.5 text-right">
                        Entrega (días)
                      </th>
                      <th className="w-[34%] px-3 py-2.5">
                        Condiciones de compra
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {paginatedSuppliers.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-8 text-center text-xs text-slate-500"
                        >
                          No hay proveedores que coincidan con tu búsqueda.
                        </td>
                      </tr>
                    ) : (
                      paginatedSuppliers.rows.map((sup) => (
                        <tr key={sup.publicId} className="hover:bg-slate-50/70">
                          <td className="truncate px-3 py-2.5">
                            <p className="truncate font-semibold text-slate-900">
                              {sup.name}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {sup.taxId ?? 'Sin RIF registrado'}
                            </p>
                          </td>
                          <td className="truncate px-3 py-2.5">
                            <p className="truncate text-slate-700">
                              {sup.phone ?? '—'}
                            </p>
                            {sup.email && (
                              <p className="truncate text-[11px] text-slate-500">
                                {sup.email}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-800">
                            {sup.supplierLeadTimeDays != null
                              ? `${sup.supplierLeadTimeDays} días`
                              : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            <p className="line-clamp-2">
                              {sup.supplierConditions?.trim() ||
                                'Sin condiciones registradas'}
                            </p>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <span>
                  Mostrando{' '}
                  <strong className="text-slate-900">
                    {paginatedSuppliers.startIdx}–{paginatedSuppliers.endIdx}
                  </strong>{' '}
                  de{' '}
                  <strong className="text-slate-900">
                    {paginatedSuppliers.totalCount}
                  </strong>
                </span>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] font-medium text-slate-500">
                      Mostrar:
                    </span>
                    {([10, 20, 50] as const).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          setSupplierPageSize(size)
                          setSupplierPage(1)
                        }}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          supplierPageSize === size
                            ? 'bg-[#7A1622] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={paginatedSuppliers.currentPage <= 1}
                      onClick={() =>
                        setSupplierPage(paginatedSuppliers.currentPage - 1)
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Anterior
                    </button>
                    <span className="font-mono text-[11px] text-slate-500">
                      {paginatedSuppliers.currentPage}/
                      {paginatedSuppliers.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={
                        paginatedSuppliers.currentPage >=
                        paginatedSuppliers.totalPages
                      }
                      onClick={() =>
                        setSupplierPage(paginatedSuppliers.currentPage + 1)
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* Modal de Detalle e Impresión PDF (@media print) */}
      {isDetailOpen &&
        createPortal(
          <div
            className="po-print-overlay fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="po-detail-title"
          >
            <div className="po-print-area flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A1622]">
                    Karsys Motriz · Orden de Compra
                  </p>
                  <h3
                    id="po-detail-title"
                    className="font-mono text-base font-bold text-slate-900"
                  >
                    {detailOrder?.orderNumber ?? 'Cargando orden...'}
                  </h3>
                  {detailOrder && (
                    <p className="text-xs text-slate-500">
                      Fecha: {formatDateShort(detailOrder.createdAt)} · Moneda:{' '}
                      {detailOrder.currency.code}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsDetailOpen(false)}
                  aria-label="Cerrar detalle de orden"
                  className="no-print rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 overflow-y-auto p-6 text-xs">
                {detailLoading ? (
                  <div className="flex items-center justify-center gap-2 py-10 text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-[#7A1622]" />
                    <span>Cargando detalle de la orden...</span>
                  </div>
                ) : detailError ? (
                  <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-medium text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{detailError}</span>
                  </div>
                ) : detailOrder ? (
                  <>
                    <div className="grid gap-3 rounded-xl border border-slate-200 bg-[#F8F9FA] p-4 sm:grid-cols-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-slate-400">
                          Proveedor
                        </p>
                        <p className="font-bold text-slate-900">
                          {detailOrder.supplier.name}
                        </p>
                        <p className="font-mono text-[11px] text-slate-600">
                          {detailOrder.supplier.taxId ?? 'Sin RIF registrado'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-slate-400">
                          Estado
                        </p>
                        <span
                          className={`mt-1 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_MAP[detailOrder.status].className}`}
                        >
                          {STATUS_BADGE_MAP[detailOrder.status].label}
                        </span>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-slate-400">
                          Tiempo de entrega estimado
                        </p>
                        <p className="font-medium text-slate-800">
                          {detailOrder.supplier.supplierLeadTimeDays != null
                            ? `${detailOrder.supplier.supplierLeadTimeDays} días`
                            : 'No especificado'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-slate-400">
                          Condiciones del proveedor
                        </p>
                        <p className="text-slate-700">
                          {detailOrder.supplier.supplierConditions?.trim() ||
                            'Sin condiciones registradas'}
                        </p>
                      </div>
                    </div>

                    {detailOrder.justification && (
                      <p className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-600">
                        <strong className="text-slate-800">
                          Justificación:
                        </strong>{' '}
                        {detailOrder.justification}
                      </p>
                    )}

                    {detailOrder.reviewReason && (
                      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                        <strong>Observación de revisión:</strong>{' '}
                        {detailOrder.reviewReason}
                      </p>
                    )}

                    <div className="max-h-[40vh] overflow-y-auto rounded-xl border border-slate-200">
                      <table className="w-full table-fixed divide-y divide-slate-200 text-left text-xs">
                        <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                          <tr>
                            <th className="w-[18%] px-3 py-2">Código</th>
                            <th className="w-[34%] px-3 py-2">Repuesto</th>
                            <th className="w-[11%] px-2 py-2 text-right">
                              Pedida
                            </th>
                            <th className="w-[11%] px-2 py-2 text-right">
                              Recibida
                            </th>
                            <th className="w-[13%] px-2 py-2 text-right">
                              Costo Unit.
                            </th>
                            <th className="w-[13%] px-3 py-2 text-right">
                              Subtotal
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {detailOrder.purchaseLines.map((line) => (
                            <tr key={line.publicId}>
                              <td className="truncate px-3 py-2 font-mono font-bold text-[#7A1622]">
                                {line.product?.internalSku ?? line.productId}
                              </td>
                              <td className="truncate px-3 py-2 text-slate-800">
                                {line.product?.name ?? 'Repuesto'}
                              </td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums">
                                {line.orderedQty}
                              </td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600">
                                {line.receivedQty}
                              </td>
                              <td className="px-2 py-2 text-right font-mono tabular-nums">
                                {line.unitCostUsd
                                  ? formatUsd(line.unitCostUsd)
                                  : '—'}
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-slate-900">
                                {formatUsd(line.subtotalUsd)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <PurchaseOrderReviewSection
                      order={detailOrder}
                      accessToken={accessToken}
                      onReviewed={handleOrderReviewed}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          Total Orden: {formatUsd(detailOrder.totalUsd)}
                        </p>
                        <p className="font-mono text-[11px] font-semibold text-[#0D9488]">
                          Equivalente BCV:{' '}
                          {formatVes(
                            convertUsdToVes(detailOrder.totalUsd, bcvRate.rate),
                          )}
                        </p>
                      </div>

                      <div className="no-print flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIsDetailOpen(false)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Cerrar
                        </button>
                        {detailOrder.purchaseLines.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleRepeatOrder(detailOrder)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D9488] bg-white px-3 py-2 text-xs font-semibold text-[#0D9488] transition-colors hover:bg-[#0D9488]/10"
                          >
                            <ShoppingBag className="h-3.5 w-3.5" />
                            <span>Repetir Orden</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#61111B]"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Imprimir / Guardar PDF</span>
                        </button>
                      </div>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </div>,
          document.body,
        )}
      {/* Modal de alta real de Proveedor (createPartner) */}
      {isSupplierModalOpen &&
        createPortal(
          <div
            className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-supplier-modal-title"
          >
            <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <div>
                  <h3
                    id="new-supplier-modal-title"
                    className="text-base font-bold text-slate-900"
                  >
                    Nuevo Proveedor
                  </h3>
                  <p className="text-xs text-slate-500">
                    Registra un proveedor activo en el directorio de compras.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSupplierModalOpen(false)}
                  aria-label="Cerrar modal de nuevo proveedor"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                noValidate
                onSubmit={handleCreateSupplier}
                className="space-y-3 overflow-y-auto px-6 py-4 text-xs"
              >
                {supplierFormError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-700"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{supplierFormError}</span>
                  </div>
                )}

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Razón Social *
                  </span>
                  <input
                    type="text"
                    required
                    value={supplierFormName}
                    aria-invalid={Boolean(supplierFieldErrors.name)}
                    onChange={(e) => {
                      setSupplierFormName(e.target.value)
                      clearSupplierFieldError('name')
                    }}
                    placeholder="Ej. Distribuidora Central C.A."
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-slate-900 outline-none ${
                      supplierFieldErrors.name
                        ? 'border-[#6B0F1A] ring-1 ring-[#6B0F1A]/20'
                        : 'border-slate-300 focus:border-[#7A1622]'
                    }`}
                  />
                  {supplierFieldErrors.name && (
                    <p className="text-[11px] font-medium text-[#6B0F1A]">
                      {supplierFieldErrors.name}
                    </p>
                  )}
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">
                      RIF / Cédula
                    </span>
                    <input
                      type="text"
                      value={supplierFormTaxId}
                      aria-invalid={Boolean(supplierFieldErrors.taxId)}
                      onChange={(e) => {
                        setSupplierFormTaxId(e.target.value)
                        clearSupplierFieldError('taxId')
                      }}
                      placeholder="J-30112233-4"
                      className={`w-full rounded-lg border bg-white px-3 py-2 font-mono text-slate-900 outline-none ${
                        supplierFieldErrors.taxId
                          ? 'border-[#6B0F1A] ring-1 ring-[#6B0F1A]/20'
                          : 'border-slate-300 focus:border-[#7A1622]'
                      }`}
                    />
                    {supplierFieldErrors.taxId && (
                      <p className="text-[11px] font-medium text-[#6B0F1A]">
                        {supplierFieldErrors.taxId}
                      </p>
                    )}
                  </label>

                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">
                      Teléfono
                    </span>
                    <input
                      type="text"
                      value={supplierFormPhone}
                      aria-invalid={Boolean(supplierFieldErrors.phone)}
                      onChange={(e) => {
                        setSupplierFormPhone(e.target.value)
                        clearSupplierFieldError('phone')
                      }}
                      placeholder="+58 412-555-0199"
                      className={`w-full rounded-lg border bg-white px-3 py-2 text-slate-900 outline-none ${
                        supplierFieldErrors.phone
                          ? 'border-[#6B0F1A] ring-1 ring-[#6B0F1A]/20'
                          : 'border-slate-300 focus:border-[#7A1622]'
                      }`}
                    />
                    {supplierFieldErrors.phone && (
                      <p className="text-[11px] font-medium text-[#6B0F1A]">
                        {supplierFieldErrors.phone}
                      </p>
                    )}
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">
                      Correo electrónico
                    </span>
                    <input
                      type="email"
                      value={supplierFormEmail}
                      aria-invalid={Boolean(supplierFieldErrors.email)}
                      onChange={(e) => {
                        setSupplierFormEmail(e.target.value)
                        clearSupplierFieldError('email')
                      }}
                      placeholder="ventas@proveedor.com"
                      className={`w-full rounded-lg border bg-white px-3 py-2 text-slate-900 outline-none ${
                        supplierFieldErrors.email
                          ? 'border-[#6B0F1A] ring-1 ring-[#6B0F1A]/20'
                          : 'border-slate-300 focus:border-[#7A1622]'
                      }`}
                    />
                    {supplierFieldErrors.email && (
                      <p className="text-[11px] font-medium text-[#6B0F1A]">
                        {supplierFieldErrors.email}
                      </p>
                    )}
                  </label>

                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">
                      Tiempo de entrega (días)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={365}
                      step={1}
                      value={supplierFormLeadTime}
                      aria-invalid={Boolean(
                        supplierFieldErrors.supplierLeadTimeDays,
                      )}
                      onChange={(e) => {
                        setSupplierFormLeadTime(e.target.value)
                        clearSupplierFieldError('supplierLeadTimeDays')
                      }}
                      placeholder="Ej. 5"
                      className={`w-full rounded-lg border bg-white px-3 py-2 font-mono text-slate-900 outline-none ${
                        supplierFieldErrors.supplierLeadTimeDays
                          ? 'border-[#6B0F1A] ring-1 ring-[#6B0F1A]/20'
                          : 'border-slate-300 focus:border-[#7A1622]'
                      }`}
                    />
                    {supplierFieldErrors.supplierLeadTimeDays && (
                      <p className="text-[11px] font-medium text-[#6B0F1A]">
                        {supplierFieldErrors.supplierLeadTimeDays}
                      </p>
                    )}
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Dirección
                  </span>
                  <input
                    type="text"
                    value={supplierFormAddress}
                    onChange={(e) => setSupplierFormAddress(e.target.value)}
                    placeholder="Ej. Zona Industrial I, Barquisimeto"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Condiciones de compra
                  </span>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={supplierFormConditions}
                    onChange={(e) => setSupplierFormConditions(e.target.value)}
                    placeholder="Ej. Crédito 15 días previa aprobación, despacho en almacén principal."
                    className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  />
                </label>

                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setIsSupplierModalOpen(false)}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={supplierFormSubmitting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#61111B] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {supplierFormSubmitting && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>
                      {supplierFormSubmitting
                        ? 'Guardando...'
                        : 'Guardar Proveedor'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
