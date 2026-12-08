import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FileText,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  User,
  WifiOff,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { HomologatedErrorAlert } from '../../common/components/homologated-error-alert'
import { AiStatusBadge } from '../../common/components/status-badges'
import type { AppError } from '../../common/types/operational'
import {
  convertUsdToVes,
  formatBcvRate,
  formatUsd,
  formatVes,
} from '../../common/utils/currency'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import { SearchableFilterCombobox } from '../components/searchable-filter-combobox'
import type { CatalogProduct, PosCartItem } from '../types/operations'
import {
  extractCategoryOptions,
  extractEngineOptionsForVehicle,
  extractVehicleOptions,
  matchesCategoryFilter,
  matchesVehicleAndEngine,
} from '../utils/vehicle-filters'

interface PosReceipt {
  idempotencyKey: string
  actionType: 'COBRO_DIRECTO' | 'RESERVA_TEMPORAL'
  customerName: string
  totalUsd: string
  totalVes: string
  offlineQueued: boolean
}

interface GeneratedQuote {
  quoteNumber: string
  customerLabel: string
  reservationMinutes: number
  bcvRate: string
  formattedText: string
}

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const
type PosPageSize = (typeof PAGE_SIZE_OPTIONS)[number]

const MAX_SELLER_DISCOUNT = 10

function summarizeLocation(location: string): string {
  const parts = location.split('·').map((p) => p.trim())
  return parts.slice(0, 2).join(' · ')
}

function pluralizeItems(count: number): string {
  return count === 1 ? '1 ítem' : `${count} ítems`
}

function createQuoteDateLabel(): string {
  return new Date().toLocaleDateString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

/**
 * Pantalla de Punto de Venta (/admin/ventas/pos) en 2 columnas (Catálogo Compacto vs. Ticket de Venta)
 * con confirmación técnica en línea, idempotencia UUIDv7 y Asistente de Consultas IA interactivo.
 */
export function PosPage() {
  const { bcvRate, currencyMode, connectionStatus } = useBackofficeAuth()
  const {
    products,
    stockRows,
    submitPosSale,
    offlinePosQueue,
    offlineConflicts,
    systemParams,
    setAiDrawerOpen,
    registerPosAiAddHandler,
    resolveConflictReleaseWebReservation,
    resolveConflictSubstituteEquivalent,
    resolveConflictConsolidatePhysicalSale,
    resolveConflictBcvRate,
    sendConflictToFinanceApproval,
  } = useBackofficeData()
  const isOffline = connectionStatus === 'OFFLINE'

  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [vehicleFilter, setVehicleFilter] = useState('ALL')
  const [engineFilter, setEngineFilter] = useState('ALL')
  const [pageSize, setPageSize] = useState<PosPageSize>(50)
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

  const sellableByCode = useMemo(() => {
    const map = new Map<string, number>()
    for (const row of stockRows) {
      map.set(
        row.sku,
        Math.max(0, row.physicalTotal - row.reserved - row.damaged - row.custody),
      )
    }
    return map
  }, [stockRows])

  const getSellableStock = (product: CatalogProduct): number =>
    sellableByCode.get(product.sku) ?? product.stockAvailable

  // Cliente colapsable
  const [customerExpanded, setCustomerExpanded] = useState(false)
  const [customerName, setCustomerName] = useState('Consumidor Final (Contado)')
  const [customerType, setCustomerType] = useState<
    'Natural' | 'Jurídico / Taller'
  >('Natural')

  // Carrito e idempotencia
  const [cart, setCart] = useState<PosCartItem[]>([])
  const [cartIdempotencyKey, setCartIdempotencyKey] = useState<string | null>(
    null,
  )

  // Modal de Cotización Generada
  const [generatedQuote, setGeneratedQuote] = useState<GeneratedQuote | null>(
    null,
  )
  const [copiedQuote, setCopiedQuote] = useState(false)

  // Cola offline colapsable y Modal de Resolución de Conflictos Offline
  const [offlineQueueExpanded, setOfflineQueueExpanded] = useState(false)
  const [conflictModalOpen, setConflictModalOpen] = useState(false)
  const [conflictIndex, setConflictIndex] = useState(0)
  const [selectedReplacementSku, setSelectedReplacementSku] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<AppError | null>(null)
  const [lastReceipt, setLastReceipt] = useState<PosReceipt | null>(null)
  const [prevIsOffline, setPrevIsOffline] = useState(isOffline)
  if (isOffline !== prevIsOffline) {
    setPrevIsOffline(isOffline)
    if (!isOffline && lastReceipt?.offlineQueued) {
      setLastReceipt(null)
    }
  }

  const getCompatibleEquivalents = (
    originalSku: string,
    requiredQty: number,
  ): CatalogProduct[] => {
    const original = products.find((p) => p.sku === originalSku)
    if (!original) {
      return []
    }
    const directEqSkus = new Set(original.equivalences.map((eq) => eq.sku))
    const origCategoryPrefix = original.sku.split('-')[0] ?? ''
    const origVehicles = original.compatibleVehicles.toLowerCase()

    return products.filter((p) => {
      if (!p.isActive || p.sku === originalSku) {
        return false
      }
      if (getSellableStock(p) < requiredQty) {
        return false
      }
      const isDirectEq =
        directEqSkus.has(p.sku) ||
        p.equivalences.some((eq) => eq.sku === originalSku)
      const isSameApp =
        p.sku.startsWith(origCategoryPrefix) &&
        origVehicles
          .split(/[,\s/]+/)
          .some((tok) => tok.length > 3 && p.compatibleVehicles.toLowerCase().includes(tok))
      return isDirectEq || isSameApp
    })
  }

  const pendingReviewConflicts = useMemo(
    () => offlineConflicts.filter((c) => c.status === 'PENDING_REVIEW'),
    [offlineConflicts],
  )

  const safeConflictIndex = Math.min(
    conflictIndex,
    Math.max(0, pendingReviewConflicts.length - 1),
  )
  const activeConflict = conflictModalOpen
    ? (pendingReviewConflicts[safeConflictIndex] ?? null)
    : null

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return products
      .filter(
        (p) =>
          p.isActive &&
          matchesCategoryFilter(p, categoryFilter) &&
          matchesVehicleAndEngine(p, vehicleFilter, engineFilter),
      )
      .filter((p) => {
        if (!query) {
          return true
        }
        return (
          p.sku.toLowerCase().includes(query) ||
          p.oemCode.toLowerCase().includes(query) ||
          p.name.toLowerCase().includes(query) ||
          p.brand.toLowerCase().includes(query) ||
          p.compatibleVehicles.toLowerCase().includes(query)
        )
      })
  }, [products, searchQuery, categoryFilter, vehicleFilter, engineFilter])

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

  const addProductDirect = (
    product: CatalogProduct,
    origin: 'AI_SUGGESTION' | 'CONFIRMED' = 'CONFIRMED',
  ) => {
    setError(null)
    setCartIdempotencyKey((prev) => prev ?? generateUuidV7())
    setCart((prev) => {
      const existing = prev.find((item) => item.sku === product.sku)
      if (existing) {
        return prev.map((item) =>
          item.sku === product.sku
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        )
      }
      return [
        ...prev,
        {
          sku: product.sku,
          name: product.name,
          unitPriceUsd: product.priceUsd,
          quantity: 1,
          discountPercent: 0,
          warehouseLocation: product.warehouseLocation,
          hasDeterminantVariable: product.hasDeterminantVariable,
          determinantVariableName: product.determinantVariableName,
          origin,
        },
      ]
    })
  }

  useEffect(() => {
    registerPosAiAddHandler((product) => {
      setCartIdempotencyKey((prevKey) => prevKey ?? generateUuidV7())
      setCart((prev) => {
        const existing = prev.find((item) => item.sku === product.sku)
        if (existing) {
          return prev.map((item) =>
            item.sku === product.sku
              ? { ...item, quantity: item.quantity + 1 }
              : item,
          )
        }
        return [
          ...prev,
          {
            sku: product.sku,
            name: product.name,
            unitPriceUsd: product.priceUsd,
            quantity: 1,
            discountPercent: 0,
            warehouseLocation: product.warehouseLocation,
            hasDeterminantVariable: product.hasDeterminantVariable,
            determinantVariableName: product.determinantVariableName,
            origin: 'AI_SUGGESTION',
          },
        ]
      })
    })
    return () => registerPosAiAddHandler(null)
  }, [registerPosAiAddHandler])

  const updateQuantity = (sku: string, delta: number) => {
    setCart((prev) => {
      const next = prev
        .map((item) =>
          item.sku === sku
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0)
      if (next.length === 0) {
        setCartIdempotencyKey(null)
      }
      return next
    })
  }

  const updateDiscount = (sku: string, rawValue: number) => {
    const clamped = Math.max(0, Math.min(25, rawValue))
    if (clamped > MAX_SELLER_DISCOUNT) {
      setError({
        code: 'AUTH-403',
        title: 'Descuento por encima del límite',
        message: `El descuento máximo sin aprobación es ${MAX_SELLER_DISCOUNT}%. Para aplicar ${clamped}%, se requiere autorización de Supervisor.`,
        severity: 'warning',
      })
      return
    }
    setError(null)
    setCart((prev) =>
      prev.map((item) =>
        item.sku === sku ? { ...item, discountPercent: clamped } : item,
      ),
    )
  }

  const removeItem = (sku: string) => {
    setCart((prev) => {
      const next = prev.filter((item) => item.sku !== sku)
      if (next.length === 0) {
        setCartIdempotencyKey(null)
      }
      return next
    })
  }

  const subtotalUsdNumber = useMemo(() => {
    return cart.reduce((acc, item) => {
      const unit = Number(item.unitPriceUsd)
      const discounted = unit * (1 - item.discountPercent / 100)
      return acc + discounted * item.quantity
    }, 0)
  }, [cart])

  const ivaUsdNumber = Math.round(subtotalUsdNumber * 0.16 * 100) / 100
  const totalUsdString = (
    Math.round((subtotalUsdNumber + ivaUsdNumber) * 100) / 100
  ).toFixed(2)
  const totalVesString = convertUsdToVes(totalUsdString, bcvRate.rate)

  const handleCheckout = (
    actionType: 'COBRO_DIRECTO' | 'RESERVA_TEMPORAL',
  ) => {
    if (cart.length === 0) {
      setError({
        code: 'VAL-001',
        title: 'Ticket de venta vacío',
        message: 'Agrega al menos un repuesto antes de procesar el cobro.',
        severity: 'warning',
      })
      return
    }

    setIsSubmitting(true)
    setError(null)
    const idempotencyKey = cartIdempotencyKey ?? generateUuidV7()
    const cleanName = customerName.replace(/\s*\([^)]*\)/g, '').trim() || customerName
    const typeLabel =
      customerType === 'Natural' ? 'Persona Natural' : 'Jurídico / Taller'
    const formattedCustomer = `${cleanName} · ${typeLabel}`

    submitPosSale({
      idempotencyKey,
      actionType,
      customerName,
      customerType,
      items: cart,
      subtotalUsd: subtotalUsdNumber.toFixed(2),
      ivaUsd: ivaUsdNumber.toFixed(2),
      totalUsd: totalUsdString,
      cachedBcvRate: bcvRate.rate,
      isOffline,
    })

    if (actionType === 'RESERVA_TEMPORAL') {
      const quoteNumber = `COT-2026-${idempotencyKey.slice(-4).toUpperCase()}`
      const quoteDate = createQuoteDateLabel()
      const lines = cart.map((item) => {
        const lineUsd = (
          Number(item.unitPriceUsd) *
          (1 - item.discountPercent / 100) *
          item.quantity
        ).toFixed(2)
        return `• ${item.quantity}x ${item.name} (${item.sku}) — ${formatUsd(item.unitPriceUsd)} c/u = ${formatUsd(lineUsd)}`
      })
      const formattedText = [
        `*KARSYS MOTRIZ — COTIZACIÓN ${quoteNumber}*`,
        `Fecha: ${quoteDate}`,
        `Cliente: ${formattedCustomer}`,
        `Vigencia: ${systemParams.reservationMinutes} min | Tasa BCV: Bs. ${formatBcvRate(bcvRate.rate)} / USD`,
        '',
        ...lines,
        '',
        `Subtotal: ${formatUsd(subtotalUsdNumber)}`,
        `IVA (16%): ${formatUsd(ivaUsdNumber)}`,
        `*TOTAL: ${formatUsd(totalUsdString)} (${formatVes(totalVesString)})*`,
      ].join('\n')

      setGeneratedQuote({
        quoteNumber,
        customerLabel: formattedCustomer,
        reservationMinutes: systemParams.reservationMinutes,
        bcvRate: formatBcvRate(bcvRate.rate),
        formattedText,
      })
      setCopiedQuote(false)
    } else {
      setLastReceipt({
        idempotencyKey,
        actionType,
        customerName: formattedCustomer,
        totalUsd: totalUsdString,
        totalVes: totalVesString,
        offlineQueued: isOffline,
      })
    }

    setCart([])
    setCartIdempotencyKey(null)
    setIsSubmitting(false)
  }

  const handleCopyQuote = async () => {
    if (!generatedQuote) {
      return
    }
    try {
      await navigator.clipboard.writeText(generatedQuote.formattedText)
      setCopiedQuote(true)
      window.setTimeout(() => setCopiedQuote(false), 2500)
    } catch {
      setCopiedQuote(true)
      window.setTimeout(() => setCopiedQuote(false), 2500)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Punto de Venta
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Facturación directa en mostrador, cotizaciones y reservas de
            inventario
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {offlinePosQueue.length > 0 && (
            <span className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
              Cola offline: {offlinePosQueue.length} pendiente(s)
            </span>
          )}

          <button
            type="button"
            onClick={() => setAiDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#0D9488] bg-white px-3.5 py-2 text-xs font-semibold text-[#0D9488] shadow-sm transition-colors hover:bg-[#0D9488]/10"
          >
            <Bot className="h-4 w-4" />
            <span>Consultas IA</span>
          </button>
        </div>
      </div>

      {isOffline && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            Modo sin conexión activo: opere sobre catálogo local. Solo se
            permiten cotizaciones y pre-ventas en cola; la emisión de factura
            fiscal definitiva está bloqueada hasta reconectar.
          </span>
        </div>
      )}

      {offlinePosQueue.length > 0 && (() => {
        const totalOfflineEstimated = offlinePosQueue
          .reduce((sum, tx) => sum + (Number(tx.totalUsd) || 0), 0)
          .toFixed(2)
        return (
          <section className="rounded-xl border border-amber-300 bg-amber-50/70 px-4 py-2.5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-amber-900">
                <Clock className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  <strong>
                    Cola Offline Pendiente: {offlinePosQueue.length} preventa(s)
                    en espera de red
                  </strong>{' '}
                  (Total estimado:{' '}
                  <strong>{formatUsd(totalOfflineEstimated)}</strong>)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOfflineQueueExpanded((prev) => !prev)}
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
              >
                {offlineQueueExpanded ? 'Ocultar detalle' : 'Ver detalle'}
              </button>
            </div>

            {offlineQueueExpanded && (
              <div className="mt-2.5 max-h-40 space-y-1.5 overflow-y-auto border-t border-amber-200 pt-2">
                {offlinePosQueue.map((tx) => (
                  <div
                    key={tx.idempotencyKey}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] font-bold text-[#7A1622]">
                        {tx.idempotencyKey}
                      </span>{' '}
                      <span className="font-medium text-slate-800">
                        · {tx.customerName} · {pluralizeItems(tx.items.length)}{' '}
                        ({formatUsd(tx.totalUsd)})
                      </span>
                    </div>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      En espera de red
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )
      })()}

      {pendingReviewConflicts.length > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 p-4 shadow-sm">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#7A1622]" />
            <div>
              <p className="text-xs font-bold text-[#7A1622]">
                Operaciones en estado &ldquo;Requiere revisión&rdquo; (
                {pendingReviewConflicts.length})
              </p>
              <p className="text-xs text-slate-700">
                Al reconectar se detectaron diferencias de existencias o tasa BCV
                en operaciones encoladas. Ninguna venta fue cancelada.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setConflictIndex(0)
              setConflictModalOpen(true)
              const first = pendingReviewConflicts[0]
              const firstIssue = first?.stockIssues[0]
              const eqs = firstIssue
                ? getCompatibleEquivalents(
                    firstIssue.sku,
                    firstIssue.requestedQty,
                  )
                : []
              setSelectedReplacementSku(eqs[0]?.sku ?? '')
            }}
            className="rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#61111B]"
          >
            Revisar y Resolver
          </button>
        </section>
      )}

      {error && (
        <HomologatedErrorAlert
          error={error}
          onDismiss={() => setError(null)}
        />
      )}

      {lastReceipt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0D9488]/35 bg-[#0D9488]/10 p-4 text-xs text-slate-800">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
            <div className="space-y-0.5">
              {lastReceipt.offlineQueued ? (
                <>
                  <p className="font-bold text-slate-900">
                    Pre-venta encolada sin conexión — {lastReceipt.customerName}
                  </p>
                  <p>
                    Total estimado:{' '}
                    <strong>{formatUsd(lastReceipt.totalUsd)}</strong> (
                    <span className="font-semibold text-[#0D9488]">
                      {formatVes(lastReceipt.totalVes)}
                    </span>
                    ) · Código{' '}
                    <span className="font-mono font-bold text-[#7A1622]">
                      {lastReceipt.idempotencyKey}
                    </span>{' '}
                    registrado en cola local (Sujeta a validación de inventario
                    y emisión de factura fiscal al reconectar)
                  </p>
                </>
              ) : (
                <>
                  <p className="font-bold text-slate-900">
                    {lastReceipt.actionType === 'COBRO_DIRECTO'
                      ? 'Cobro procesado'
                      : 'Cotización / Reserva guardada'}{' '}
                    — {lastReceipt.customerName}
                  </p>
                  <p>
                    Total: <strong>{formatUsd(lastReceipt.totalUsd)}</strong> (
                    <span className="font-semibold text-[#0D9488]">
                      {formatVes(lastReceipt.totalVes)}
                    </span>
                    ) · Registrado y enviado a Inventario y Facturación
                  </p>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLastReceipt(null)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Ocultar
          </button>
        </div>
      )}

      {/* Distribución POS estándar de 2 columnas (7 / 5) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Columna Izquierda: Catálogo de Repuestos Compacto */}
        <section className="flex h-full flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-7">
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setCurrentPage(1)
                }}
                placeholder="Buscar repuesto por código, OEM, nombre o vehículo..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/15"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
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
            </div>
          </div>

          {/* Lista compacta en filas horizontales densas con scroll interno */}
          <div className="min-h-[360px] max-h-[430px] flex-1 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200 pr-1">
            {paginatedProducts.map((product) => (
              <div
                key={product.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors hover:bg-slate-50/80"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-slate-900">
                      {product.sku}
                    </span>
                    <span className="truncate font-semibold text-slate-800">
                      {product.name}
                    </span>
                    {product.hasDeterminantVariable && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                        {product.determinantVariableName}:{' '}
                        {product.determinantVariableValue}
                      </span>
                    )}
                    {product.compatibilityScope === 'universal' && (
                      <span className="rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700">
                        Universal
                      </span>
                    )}
                    {product.compatibilityScope === 'pending' && (
                      <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                        Pendiente verif.
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-[#7A1622]" />
                      {summarizeLocation(product.warehouseLocation)}
                    </span>
                    <span
                      className={`font-semibold ${
                        getSellableStock(product) === 0
                          ? 'text-red-700'
                          : 'text-[#0D9488]'
                      }`}
                    >
                      {getSellableStock(product) === 0
                        ? '0 disponibles'
                        : `Stock: ${getSellableStock(product)}`}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right tabular-nums">
                    <p className="font-bold text-slate-900">
                      {formatUsd(product.priceUsd)}
                    </p>
                    <p className="text-[11px] font-semibold text-[#0D9488]">
                      {formatVes(
                        convertUsdToVes(product.priceUsd, bcvRate.rate),
                      )}
                    </p>
                  </div>

                  {getSellableStock(product) <= 0 ? (
                    <button
                      type="button"
                      disabled
                      className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-400"
                    >
                      <span>Agotado</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => addProductDirect(product, 'CONFIRMED')}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#7A1622] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#61111B]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Agregar</span>
                    </button>
                  )}
                </div>
              </div>
            ))}

            {paginatedProducts.length === 0 && (
              <p className="px-4 py-8 text-center text-xs text-slate-500">
                No se encontraron repuestos con esa búsqueda o categoría.
              </p>
            )}
          </div>

          {/* Paginación configurable (10 / 20 / 50) */}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Mostrando <strong className="text-slate-900">{showingFrom}–{showingTo}</strong> de{' '}
              <strong className="text-slate-900">{totalCatalogCount}</strong>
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
        </section>

        {/* Columna Derecha: Ticket de Venta Unificado */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-5">
          <div className="space-y-4">
            {/* Bloque de Cliente Colapsable */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-[#7A1622]" />
                  <div>
                    <p className="font-bold text-slate-900">{customerName}</p>
                    <p className="text-[11px] text-slate-500">{customerType}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setCustomerExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <span>Cambiar / Asignar cliente</span>
                  {customerExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {customerExpanded && (
                <div className="mt-3 grid gap-2.5 border-t border-slate-200 pt-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">
                      Nombre / Razón social
                    </span>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#7A1622] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">
                      Tipo de persona
                    </span>
                    <select
                      value={customerType}
                      onChange={(e) =>
                        setCustomerType(
                          e.target.value as 'Natural' | 'Jurídico / Taller',
                        )
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#7A1622] focus:outline-none"
                    >
                      <option value="Natural">Natural</option>
                      <option value="Jurídico / Taller">
                        Jurídico / Taller
                      </option>
                    </select>
                  </label>
                </div>
              )}
            </div>

            {/* Encabezado del Ticket */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-[#7A1622]" />
                <h2 className="text-sm font-bold text-slate-900">
                  Ticket de Venta
                </h2>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                {pluralizeItems(cart.length)}
              </span>
            </div>

            {/* Lista de ítems en el ticket con altura fija y scroll interno */}
            <div className="h-[260px] divide-y divide-slate-200 overflow-y-auto pr-1">
              {cart.map((item) => {
                const lineUsd = (
                  Number(item.unitPriceUsd) *
                  (1 - item.discountPercent / 100) *
                  item.quantity
                ).toFixed(2)
                const lineVes = convertUsdToVes(lineUsd, bcvRate.rate)

                return (
                  <div key={item.sku} className="space-y-2 py-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-slate-900">
                            {item.sku}
                          </span>
                          {item.origin === 'AI_SUGGESTION' && (
                            <AiStatusBadge status="AI_SUGGESTION" />
                          )}
                        </div>
                        <p className="truncate font-medium text-slate-700">
                          {item.name}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.sku)}
                        aria-label={`Quitar ${item.sku}`}
                        className="rounded p-1 text-slate-400 hover:text-[#7A1622]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-1 py-0.5">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.sku, -1)}
                            aria-label="Disminuir cantidad"
                            className="rounded p-0.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center font-bold tabular-nums text-slate-900">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.sku, 1)}
                            aria-label="Aumentar cantidad"
                            className="rounded p-0.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <label className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <span>Desc.%</span>
                          <input
                            type="number"
                            min={0}
                            max={25}
                            value={item.discountPercent}
                            onChange={(e) =>
                              updateDiscount(
                                item.sku,
                                Number(e.target.value) || 0,
                              )
                            }
                            aria-label={`Descuento para ${item.sku}`}
                            className="w-12 rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-center text-xs font-semibold text-slate-900"
                          />
                        </label>
                      </div>

                      <div className="text-right tabular-nums">
                        {(currencyMode === 'USD' ||
                          currencyMode === 'DUAL') && (
                          <span className="font-bold text-slate-900">
                            {formatUsd(lineUsd)}
                          </span>
                        )}
                        {(currencyMode === 'VES' ||
                          currencyMode === 'DUAL') && (
                          <span className="ml-1.5 text-[11px] font-semibold text-[#0D9488]">
                            ({formatVes(lineVes)})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}

              {cart.length === 0 && (
                <div className="flex h-full items-center justify-center text-center text-xs text-slate-500">
                  Agrega repuestos desde el catálogo o desde Consultas IA.
                </div>
              )}
            </div>
          </div>

          {/* Totales y Acciones al pie del panel derecho */}
          <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatUsd(subtotalUsdNumber)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>IVA (16%)</span>
                <span>{formatUsd(ivaUsdNumber)}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-slate-100 pt-2">
                <span className="text-sm font-bold text-slate-900">
                  Total Dual
                </span>
                <div className="text-right">
                  <p className="text-xl font-bold text-slate-900">
                    {formatUsd(totalUsdString)}
                  </p>
                  <p className="text-xs font-semibold text-[#0D9488]">
                    {formatVes(totalVesString)}
                  </p>
                </div>
              </div>
            </div>

            {cartIdempotencyKey && (
              <p className="truncate font-mono text-[10px] text-slate-400">
                Ref. operación: {cartIdempotencyKey}
              </p>
            )}

            <div className="space-y-2">
              {isOffline ? (
                <>
                  <button
                    type="button"
                    disabled
                    className="w-full cursor-not-allowed rounded-lg bg-slate-200 px-4 py-2 text-xs font-semibold text-slate-500"
                  >
                    Emitir Factura Fiscal (Bloqueado sin conexión)
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleCheckout('COBRO_DIRECTO')}
                    className="w-full rounded-lg bg-[#7A1622] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B] disabled:opacity-50"
                  >
                    Encolar Pre-Venta Offline
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleCheckout('COBRO_DIRECTO')}
                  className="w-full rounded-lg bg-[#7A1622] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B] disabled:opacity-50"
                >
                  Emitir Factura Fiscal / Cobrar
                </button>
              )}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleCheckout('RESERVA_TEMPORAL')}
                className="w-full rounded-lg border border-[#7A1622] bg-white px-4 py-2 text-xs font-semibold text-[#7A1622] transition-colors hover:bg-[#7A1622]/5 disabled:opacity-50"
              >
                Guardar Cotización / Reserva
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Modal de Cotización Generada */}
      {generatedQuote && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quote-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-400/40 p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-[#7A1622]" />
                <div>
                  <h2
                    id="quote-modal-title"
                    className="text-base font-bold text-slate-900"
                  >
                    Cotización Generada · {generatedQuote.quoteNumber}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {generatedQuote.customerLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGeneratedQuote(null)}
                aria-label="Cerrar modal de cotización"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-700">
              <span>
                Vigencia de reserva:{' '}
                <strong>{generatedQuote.reservationMinutes} min</strong>
              </span>
              <span>
                Tasa BCV:{' '}
                <strong className="text-[#0D9488]">
                  Bs. {generatedQuote.bcvRate} / USD
                </strong>
              </span>
            </div>

            <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-800">
              {generatedQuote.formattedText}
            </pre>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setGeneratedQuote(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleCopyQuote()
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B]"
              >
                {copiedQuote ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>¡Copiado! Listo para pegar en WhatsApp Web</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>Copiar para WhatsApp</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Resolución de Conflictos Offline */}
      {activeConflict && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="conflict-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
        >
          <div className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 shrink-0 text-[#7A1622]" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      id="conflict-modal-title"
                      className="text-sm font-bold text-slate-900"
                    >
                      Resolución de Conflicto — Requiere revisión
                    </h2>
                    <span className="rounded-full bg-[#7A1622]/10 px-2 py-0.5 text-[11px] font-bold text-[#7A1622]">
                      Conflicto {safeConflictIndex + 1} de{' '}
                      {pendingReviewConflicts.length}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-slate-500">
                    ID: {activeConflict.id}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {pendingReviewConflicts.length > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safeConflictIndex === 0}
                      onClick={() =>
                        setConflictIndex((idx) => Math.max(0, idx - 1))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ← Anterior
                    </button>
                    <button
                      type="button"
                      disabled={
                        safeConflictIndex >= pendingReviewConflicts.length - 1
                      }
                      onClick={() =>
                        setConflictIndex((idx) =>
                          Math.min(pendingReviewConflicts.length - 1, idx + 1),
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Siguiente →
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setConflictModalOpen(false)}
                  aria-label="Cerrar modal de conflicto"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-slate-200 bg-[#F8F9FA] p-3.5">
                <p className="font-bold text-slate-900">
                  Cliente: {activeConflict.transaction.customerName}
                </p>
                <p className="text-slate-600">
                  Total en cola: {formatUsd(activeConflict.transaction.totalUsd)}
                </p>
              </div>

              {activeConflict.conflictingOrderNumber && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0D9488]/30 bg-[#0D9488]/5 p-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-[#0D9488]">
                      Origen del Choque
                    </p>
                    <p className="mt-0.5 text-xs text-slate-800">
                      Choca con:{' '}
                      <strong>
                        Pedido Web {activeConflict.conflictingOrderNumber}
                      </strong>{' '}
                      · {activeConflict.conflictingCustomer} ·{' '}
                      <span className="font-semibold text-emerald-700">
                        {activeConflict.conflictingPaymentStatus}
                      </span>
                    </p>
                  </div>
                  <Link
                    to={`/admin/ventas/pedidos?order=${encodeURIComponent(activeConflict.conflictingOrderNumber)}&from=pos`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#0D9488]/40 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0D9488] hover:bg-[#0D9488]/10"
                  >
                    Ver pedido web en Despacho →
                  </Link>
                </div>
              )}

              {activeConflict.stockIssues.length > 0 && (() => {
                const primaryIssue = activeConflict.stockIssues[0]
                const compatibleEquivalents = getCompatibleEquivalents(
                  primaryIssue.sku,
                  primaryIssue.requestedQty,
                )
                const canReleaseWeb = activeConflict.stockIssues.every((issue) => {
                  const row = stockRows.find((r) => r.sku === issue.sku)
                  if (!row) {
                    return false
                  }
                  const physicalReleasable = Math.max(
                    0,
                    row.physicalTotal - row.damaged - row.custody,
                  )
                  return physicalReleasable >= issue.requestedQty
                })
                const originalCartItem = activeConflict.transaction.items.find(
                  (i) => i.sku === primaryIssue.sku,
                )
                const selectedReplacement = compatibleEquivalents.find(
                  (p) => p.sku === selectedReplacementSku,
                )
                const previewItems = selectedReplacement
                  ? activeConflict.transaction.items.map((item) =>
                      item.sku === primaryIssue.sku
                        ? {
                            ...item,
                            unitPriceUsd: selectedReplacement.priceUsd,
                          }
                        : item,
                    )
                  : []
                const previewSubtotal = previewItems.reduce((acc, item) => {
                  const discounted =
                    Number(item.unitPriceUsd) * (1 - item.discountPercent / 100)
                  return acc + discounted * item.quantity
                }, 0)
                const previewIva = Math.round(previewSubtotal * 0.16 * 100) / 100
                const previewTotalUsd = (
                  Math.round((previewSubtotal + previewIva) * 100) / 100
                ).toFixed(2)
                const previewTotalVes = convertUsdToVes(
                  previewTotalUsd,
                  bcvRate.rate,
                )

                return (
                  <div className="space-y-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5">
                    <p className="font-bold text-amber-900">
                      Conflicto de Existencias:
                    </p>
                    {activeConflict.stockIssues.map((issue) => (
                      <p key={issue.sku} className="text-amber-900">
                        • <strong>{issue.sku}</strong> ({issue.name}): solicitadas{' '}
                        <strong>{issue.requestedQty}</strong> uds, vendible actual{' '}
                        <strong>{issue.availableSellable}</strong> uds.
                      </p>
                    ))}

                    <div className="space-y-2 pt-2">
                      <button
                        type="button"
                        disabled={!canReleaseWeb}
                        onClick={() => {
                          resolveConflictReleaseWebReservation(
                            activeConflict.id,
                          )
                        }}
                        className="w-full rounded-lg bg-[#7A1622] px-3.5 py-2 text-left text-xs font-semibold text-white hover:bg-[#61111B] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {activeConflict.type === 'BOTH'
                          ? 'Liberar reserva web sin pago (luego aprobar tasa)'
                          : 'Liberar reserva web sin pago y confirmar venta'}
                      </button>

                      <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Seleccionar repuesto equivalente"
                            value={selectedReplacementSku}
                            onChange={(e) =>
                              setSelectedReplacementSku(e.target.value)
                            }
                            disabled={compatibleEquivalents.length === 0}
                            className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 disabled:bg-slate-100"
                          >
                            {compatibleEquivalents.length === 0 ? (
                              <option value="">
                                Sin equivalentes compatibles con stock suficiente
                              </option>
                            ) : (
                              compatibleEquivalents.map((p) => (
                                <option key={p.sku} value={p.sku}>
                                  {p.sku} — {p.name} (Stock: {getSellableStock(p)}{' '}
                                  · {formatUsd(p.priceUsd)})
                                </option>
                              ))
                            )}
                          </select>
                          <button
                            type="button"
                            disabled={!selectedReplacement}
                            onClick={() => {
                              if (!selectedReplacement) {
                                return
                              }
                              resolveConflictSubstituteEquivalent(
                                activeConflict.id,
                                primaryIssue.sku,
                                selectedReplacement.sku,
                              )
                            }}
                            className="rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B7D72] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            Sustituir por repuesto equivalente en stock
                          </button>
                        </div>

                        {selectedReplacement && originalCartItem && (
                          <div className="space-y-1 rounded-lg border border-[#0D9488]/25 bg-[#0D9488]/5 p-2.5 text-[11px] text-slate-700">
                            <div className="flex justify-between">
                              <span>Precio Unit. Original vs. Equivalente:</span>
                              <span className="font-mono font-semibold text-slate-900">
                                {formatUsd(originalCartItem.unitPriceUsd)} →{' '}
                                <strong className="text-[#0D9488]">
                                  {formatUsd(selectedReplacement.priceUsd)}
                                </strong>
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Nuevo Subtotal USD:</span>
                              <span className="font-mono font-semibold">
                                {formatUsd(previewSubtotal)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>IVA (16%):</span>
                              <span className="font-mono font-semibold">
                                {formatUsd(previewIva)}
                              </span>
                            </div>
                            <div className="flex justify-between border-t border-[#0D9488]/20 pt-1 text-xs font-bold text-slate-900">
                              <span>Nuevo Total a Cobrar:</span>
                              <span className="font-mono">
                                {formatUsd(previewTotalUsd)} ·{' '}
                                <span className="text-[#0D9488]">
                                  {formatVes(previewTotalVes)}
                                </span>
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          resolveConflictConsolidatePhysicalSale(
                            activeConflict.id,
                          )
                        }}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100/60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          Consolidar venta presencial (Marcar incidencia en
                          pedido web)
                        </span>
                      </button>
                    </div>
                  </div>
                )
              })()}

              {(activeConflict.type === 'RATE' ||
                activeConflict.type === 'BOTH') && (() => {
                const oldTotalBs = convertUsdToVes(
                  activeConflict.transaction.totalUsd,
                  activeConflict.cachedBcvRate,
                )
                const newTotalBs = convertUsdToVes(
                  activeConflict.transaction.totalUsd,
                  activeConflict.currentBcvRate,
                )
                const diffNum = Number(newTotalBs) - Number(oldTotalBs)
                const diffSign = diffNum >= 0 ? '+' : '-'
                const diffBsFormatted = formatVes(
                  Math.abs(diffNum).toFixed(2),
                )

                return (
                  <div className="space-y-3 rounded-xl border border-[#0D9488]/30 bg-[#0D9488]/10 p-3.5">
                    <p className="font-bold text-slate-900">
                      Conflicto de Tasa BCV:
                    </p>

                    <div className="space-y-1.5 rounded-lg border border-[#0D9488]/25 bg-white p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-slate-600">
                          Tasa al encolar:{' '}
                          <strong className="font-mono text-slate-900">
                            Bs. {activeConflict.cachedBcvRate} / USD
                          </strong>
                        </span>
                        <span className="font-mono font-semibold text-slate-700">
                          Total original: {formatVes(oldTotalBs)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-slate-600">
                          Tasa BCV vigente:{' '}
                          <strong className="font-mono text-[#0D9488]">
                            Bs. {activeConflict.currentBcvRate} / USD
                          </strong>
                        </span>
                        <span className="font-mono font-semibold text-[#0D9488]">
                          Nuevo total: {formatVes(newTotalBs)} · Diferencial:{' '}
                          {diffSign}
                          {diffBsFormatted}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() =>
                          resolveConflictBcvRate(
                            activeConflict.id,
                            'keep_original_rate',
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-left text-xs font-semibold text-slate-800 hover:border-[#7A1622] hover:bg-slate-50"
                      >
                        <span className="block">
                          Mantener tasa de contingencia (Bs.{' '}
                          {activeConflict.cachedBcvRate})
                        </span>
                        <span className="mt-0.5 block text-[11px] font-normal text-slate-500">
                          Para pagos en Bs. ya recibidos en mostrador.
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          resolveConflictBcvRate(
                            activeConflict.id,
                            'apply_current_rate',
                          )
                        }
                        className="w-full rounded-lg bg-[#0D9488] px-3.5 py-2 text-left text-xs font-semibold text-white hover:bg-[#0B7D72]"
                      >
                        <span className="block">
                          Actualizar a tasa BCV vigente (Bs.{' '}
                          {activeConflict.currentBcvRate})
                        </span>
                        <span className="mt-0.5 block text-[11px] font-normal text-white/85">
                          Recalcula el total en Bs. antes de emitir factura.
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          sendConflictToFinanceApproval(activeConflict.id)
                        }}
                        className="w-full rounded-lg border border-[#0D9488]/30 bg-white/70 px-3.5 py-1.5 text-[11px] font-semibold text-[#0D9488] hover:bg-white"
                      >
                        Enviar a aprobación de Finanzas (Caja)
                      </button>
                    </div>
                  </div>
                )
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
