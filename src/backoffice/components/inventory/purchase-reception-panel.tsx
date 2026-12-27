import { CheckCircle2, ClipboardList, WifiOff, X } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  getPurchaseReceiptPreview,
  listBackendStockLocations,
  listIncomingStockPickings,
  listReceivablePurchaseOrders,
  receivePurchase,
  type BackendIncomingStockPicking,
  type BackendPurchaseOrder,
  type BackendPurchaseReceipt,
  type BackendReceiptPreviewLine,
  type BackendStockLocation,
} from '../../../common/api/domains/inventory-api'
import {
  GraphQLRequestError,
  toHomologatedAppError,
} from '../../../common/api/graphql-client'
import { HomologatedErrorAlert } from '../../../common/components/homologated-error-alert'
import type { AppError } from '../../../common/types/operational'
import { generateUuidV7 } from '../../../common/utils/uuid'
import { useBackofficeAuth } from '../backoffice-auth-store'
import { ReceptionDetailScreen } from './reception-detail-screen'
import {
  ReceptionHistoryTable,
  type HistoryPageSize,
} from './reception-history-table'
import { ReceptionOrderScreen } from './reception-order-screen'
import { ReceptionOrdersList } from './reception-orders-list'
import {
  formatQty,
  isDamagedLocation,
  isSellableLocation,
  PICKING_STATUS_LABELS,
  type EditableReceiptLine,
} from './reception-utils'

interface IdempotencyAttempt {
  fingerprint: string
  publicId: string
}

function buildInitialLinesFromOrder(
  order: BackendPurchaseOrder,
): EditableReceiptLine[] {
  return order.purchaseLines.map((line) => {
    const ordered = Number(line.orderedQty) || 0
    const received = Number(line.receivedQty) || 0
    const pending = Math.max(0, ordered - received)
    return {
      rowKey: `${line.id}-base`,
      purchaseLineId: line.id,
      productId: line.productId,
      sku: line.product.internalSku,
      name: line.product.name,
      orderedQty: line.orderedQty,
      receivedQty: line.receivedQty,
      pendingQty: String(pending),
      doneQty: pending > 0 ? String(Math.floor(pending)) : '0',
      condition: 'AVAILABLE',
      locationId: '',
    }
  })
}

type ReceptionSubTab = 'PENDIENTES' | 'HISTORIAL'

/**
 * Orquestador de Recepción de Mercancía:
 * - Sub-vistas a ancho completo: Pendientes por recibir | Historial de recepciones (carga bajo demanda y paginación skip/take).
 * - Detalle a pantalla completa (sin modales) al pulsar Recibir o Ver.
 */
export function PurchaseReceptionPanel() {
  const { accessToken, connectionStatus } = useBackofficeAuth()

  const [subTab, setSubTab] = useState<ReceptionSubTab>('PENDIENTES')
  const [orders, setOrders] = useState<BackendPurchaseOrder[]>([])
  const [locations, setLocations] = useState<BackendStockLocation[]>([])
  const [history, setHistory] = useState<BackendIncomingStockPicking[]>([])
  const [historyPage, setHistoryPage] = useState(1)
  const [historyPageSize, setHistoryPageSize] = useState<HistoryPageSize>(10)
  const [historyHasMore, setHistoryHasMore] = useState(false)
  const [viewingPicking, setViewingPicking] =
    useState<BackendIncomingStockPicking | null>(null)

  const [selectedOrderPublicId, setSelectedOrderPublicId] = useState<
    string | null
  >(null)
  const [destLocationId, setDestLocationId] = useState<string>('')
  const [lines, setLines] = useState<EditableReceiptLine[]>([])

  const [loadingOrders, setLoadingOrders] = useState(true)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [loadError, setLoadError] = useState<AppError | null>(null)
  const [historyError, setHistoryError] = useState<AppError | null>(null)
  const [submitError, setSubmitError] = useState<AppError | null>(null)
  const [lastReceipt, setLastReceipt] = useState<BackendPurchaseReceipt | null>(
    null,
  )
  const [lastReceiptProductMeta, setLastReceiptProductMeta] = useState<
    Record<string, { sku: string; name: string }>
  >({})

  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [toastClosing, setToastClosing] = useState(false)
  const toastDismissTimerRef = useRef<number | null>(null)
  const pendingAttemptRef = useRef<IdempotencyAttempt | null>(null)
  const locationsLoadedRef = useRef(false)
  const historyLoadedRef = useRef(false)

  const dismissToast = useCallback(() => {
    if (toastDismissTimerRef.current !== null) {
      window.clearTimeout(toastDismissTimerRef.current)
    }
    setToastClosing(true)
    toastDismissTimerRef.current = window.setTimeout(() => {
      setToastMessage(null)
      setToastClosing(false)
      toastDismissTimerRef.current = null
    }, 300)
  }, [])

  useEffect(() => {
    if (!toastMessage) {
      return
    }
    setToastClosing(false)
    const closeTimer = window.setTimeout(() => setToastClosing(true), 5000)
    const removeTimer = window.setTimeout(() => {
      setToastMessage(null)
      setToastClosing(false)
    }, 5300)
    return () => {
      window.clearTimeout(closeTimer)
      window.clearTimeout(removeTimer)
      if (toastDismissTimerRef.current !== null) {
        window.clearTimeout(toastDismissTimerRef.current)
        toastDismissTimerRef.current = null
      }
    }
  }, [toastMessage])

  const selectedOrder = useMemo(
    () =>
      selectedOrderPublicId
        ? (orders.find((o) => o.publicId === selectedOrderPublicId) ?? null)
        : null,
    [orders, selectedOrderPublicId],
  )

  const sellableLocations = useMemo(
    () => locations.filter(isSellableLocation),
    [locations],
  )

  const selectedDestLocation = useMemo(
    () => locations.find((loc) => loc.id === destLocationId) ?? null,
    [locations, destLocationId],
  )

  const compatibleLocations = useMemo(() => {
    const scoped = selectedDestLocation
      ? locations.filter(
          (loc) => loc.warehouseId === selectedDestLocation.warehouseId,
        )
      : locations
    return {
      AVAILABLE: scoped.filter(isSellableLocation),
      DAMAGED: scoped.filter(isDamagedLocation),
    }
  }, [locations, selectedDestLocation])

  const productMetaById = useMemo(() => {
    const map = new Map<string, { sku: string; name: string }>()
    for (const order of orders) {
      for (const line of order.purchaseLines) {
        map.set(line.productId, {
          sku: line.product.internalSku,
          name: line.product.name,
        })
      }
    }
    return map
  }, [orders])

  const loadHistory = useCallback(
    async (page = historyPage, size = historyPageSize) => {
      setLoadingHistory(true)
      setHistoryError(null)
      try {
        const result = await listIncomingStockPickings(accessToken, {
          skip: (page - 1) * size,
          take: size,
        })
        historyLoadedRef.current = true
        setHistory(result.items)
        setHistoryHasMore(result.hasMore)
      } catch (err) {
        setHistory([])
        setHistoryHasMore(false)
        setHistoryError(
          toHomologatedAppError(
            err,
            'No se pudo cargar el historial de recepciones.',
          ),
        )
      } finally {
        setLoadingHistory(false)
      }
    },
    [accessToken, historyPage, historyPageSize],
  )

  const loadOrdersAndLocations = useCallback(
    async (forceLocations = false) => {
      setLoadingOrders(true)
      setLoadError(null)
      try {
        const shouldFetchLocations =
          forceLocations || !locationsLoadedRef.current
        const [receivableOrders, activeLocations] = await Promise.all([
          listReceivablePurchaseOrders(accessToken),
          shouldFetchLocations
            ? listBackendStockLocations({ isActive: true }, accessToken, {
                forceRefresh: forceLocations,
              })
            : Promise.resolve(null),
        ])

        setOrders(receivableOrders)
        if (activeLocations) {
          locationsLoadedRef.current = true
          setLocations(activeLocations)
          const firstSellable = activeLocations.find(isSellableLocation)
          setDestLocationId((prev) =>
            prev && activeLocations.some((l) => l.id === prev)
              ? prev
              : (firstSellable?.id ?? activeLocations[0]?.id ?? ''),
          )
        }
      } catch (err) {
        setOrders([])
        setLoadError(
          toHomologatedAppError(
            err,
            'No se pudieron cargar las órdenes de compra o ubicaciones del servidor.',
          ),
        )
      } finally {
        setLoadingOrders(false)
      }
    },
    [accessToken],
  )

  // Al entrar solo carga órdenes pendientes y ubicaciones; el historial se carga bajo demanda.
  useEffect(() => {
    void loadOrdersAndLocations(false)
  }, [loadOrdersAndLocations])

  useEffect(() => {
    if (subTab === 'HISTORIAL' && !historyLoadedRef.current) {
      void loadHistory(historyPage, historyPageSize)
    }
  }, [subTab, historyPage, historyPageSize, loadHistory])

  const hydratePreviewForOrder = useCallback(
    async (order: BackendPurchaseOrder) => {
      setLoadingPreview(true)
      setSubmitError(null)
      try {
        const previewLines: BackendReceiptPreviewLine[] =
          await getPurchaseReceiptPreview(order.publicId, accessToken)
        const orderLineMap = new Map(order.purchaseLines.map((l) => [l.id, l]))

        const mapped: EditableReceiptLine[] = previewLines.map((pl) => {
          const matchedLine = orderLineMap.get(pl.purchaseLineId)
          const pendingNum = Number(pl.pendingQty)
          const initialDone =
            Number.isFinite(pendingNum) && pendingNum > 0
              ? String(Math.floor(pendingNum))
              : '0'
          return {
            rowKey: `${pl.purchaseLineId}-base`,
            purchaseLineId: pl.purchaseLineId,
            productId: pl.productId,
            sku: matchedLine?.product.internalSku ?? pl.productId,
            name: matchedLine?.product.name ?? `Producto #${pl.productId}`,
            orderedQty: pl.orderedQty,
            receivedQty: pl.receivedQty,
            pendingQty: pl.pendingQty,
            doneQty: initialDone,
            condition: 'AVAILABLE',
            locationId: '',
          }
        })
        setLines(mapped)
      } catch (err) {
        setSubmitError(
          toHomologatedAppError(
            err,
            'No se pudo refrescar la previsualización de la orden de compra.',
          ),
        )
      } finally {
        setLoadingPreview(false)
      }
    },
    [accessToken],
  )

  const handleSelectOrder = (order: BackendPurchaseOrder) => {
    setSubmitError(null)
    pendingAttemptRef.current = null
    setSelectedOrderPublicId(order.publicId)
    // Muestra las líneas inmediatamente mientras purchaseReceiptPreview confirma saldos frescos
    setLines(buildInitialLinesFromOrder(order))
    void hydratePreviewForOrder(order)
  }

  const handleBackToList = () => {
    setSelectedOrderPublicId(null)
    setSubmitError(null)
    pendingAttemptRef.current = null
  }

  const handleUpdateLine = (
    rowKey: string,
    patch: Partial<EditableReceiptLine>,
  ) => {
    setSubmitError(null)
    setLines((prev) =>
      prev.map((line) => {
        if (line.rowKey !== rowKey) {
          return line
        }
        const next = { ...line, ...patch }
        if (patch.condition && patch.condition !== line.condition) {
          const candidates = compatibleLocations[patch.condition]
          next.locationId =
            patch.condition === 'AVAILABLE' ? '' : (candidates[0]?.id ?? '')
        }
        return next
      }),
    )
  }

  const handleSplitLine = (line: EditableReceiptLine) => {
    const newRowKey = `${line.purchaseLineId}-${generateUuidV7().slice(0, 8)}`
    const damagedLoc = compatibleLocations.DAMAGED[0]?.id ?? ''
    setLines((prev) => {
      const idx = prev.findIndex((item) => item.rowKey === line.rowKey)
      if (idx === -1) {
        return prev
      }
      const clone: EditableReceiptLine = {
        ...line,
        rowKey: newRowKey,
        doneQty: '0',
        condition: 'DAMAGED',
        locationId: damagedLoc,
      }
      return [...prev.slice(0, idx + 1), clone, ...prev.slice(idx + 1)]
    })
  }

  const handleRemoveSplitRow = (rowKey: string) => {
    setLines((prev) => prev.filter((item) => item.rowKey !== rowKey))
  }

  const lineValidation = useMemo(() => {
    const errorsByRowKey = new Map<string, string>()
    const sumByPurchaseLineId = new Map<string, number>()

    for (const line of lines) {
      const raw = line.doneQty.trim()
      if (raw === '') {
        continue
      }
      if (!/^\d+$/.test(raw)) {
        errorsByRowKey.set(
          line.rowKey,
          'Ingresa solo números enteros mayores o iguales a 0.',
        )
        continue
      }
      const num = Number(raw)
      if (!Number.isInteger(num) || num < 0) {
        errorsByRowKey.set(
          line.rowKey,
          'Ingresa solo números enteros mayores o iguales a 0.',
        )
        continue
      }
      sumByPurchaseLineId.set(
        line.purchaseLineId,
        (sumByPurchaseLineId.get(line.purchaseLineId) ?? 0) + num,
      )
    }

    for (const line of lines) {
      if (errorsByRowKey.has(line.rowKey)) {
        continue
      }
      const raw = line.doneQty.trim()
      const num = raw === '' ? 0 : Number(raw)
      const pending = Number(line.pendingQty)
      const pendingLabel = formatQty(line.pendingQty)
      if (Number.isFinite(pending) && num > pending) {
        errorsByRowKey.set(
          line.rowKey,
          `No puede superar las ${pendingLabel} unidades pendientes.`,
        )
        continue
      }
      const combined = sumByPurchaseLineId.get(line.purchaseLineId) ?? 0
      if (Number.isFinite(pending) && combined > pending && num > 0) {
        errorsByRowKey.set(
          line.rowKey,
          `La suma de líneas divididas (${formatQty(String(combined))}) no puede superar las ${pendingLabel} unidades pendientes.`,
        )
      }
    }

    let totalUnits = 0
    for (const total of sumByPurchaseLineId.values()) {
      totalUnits += total
    }

    const groupedErrorsMap = new Map<string, string>()
    for (const line of lines) {
      const msg = errorsByRowKey.get(line.rowKey)
      if (msg && !groupedErrorsMap.has(line.purchaseLineId)) {
        groupedErrorsMap.set(line.purchaseLineId, `${line.sku}: ${msg}`)
      }
    }

    return {
      errorsByRowKey,
      groupedErrors: Array.from(groupedErrorsMap.values()),
      hasInvalidLines: errorsByRowKey.size > 0,
      totalUnitsToReceive: totalUnits,
    }
  }, [lines])

  const canSubmit =
    !isSubmitting &&
    !loadingOrders &&
    !loadingPreview &&
    Boolean(selectedOrder) &&
    Boolean(destLocationId) &&
    connectionStatus !== 'OFFLINE' &&
    lineValidation.totalUnitsToReceive > 0 &&
    !lineValidation.hasInvalidLines

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitError(null)

    if (!selectedOrder || !destLocationId || lineValidation.hasInvalidLines) {
      return
    }

    const activeLines = lines.filter((line) => {
      const raw = line.doneQty.trim()
      if (!raw || !/^\d+$/.test(raw)) {
        return false
      }
      const qty = Number(raw)
      return Number.isInteger(qty) && qty > 0
    })

    if (activeLines.length === 0) {
      return
    }

    for (const line of activeLines) {
      if (line.condition === 'DAMAGED' && !line.locationId) {
        setSubmitError({
          code: 'VAL-001',
          title: 'Ubicación de dañados requerida',
          message: `La línea dañada de ${line.sku} requiere una ubicación de tipo dañados en el mismo almacén.`,
          severity: 'warning',
        })
        return
      }
    }

    const payloadLines = activeLines.map((line) => ({
      productId: line.productId,
      doneQty: line.doneQty.trim(),
      condition: line.condition,
      ...(line.locationId ? { locationId: line.locationId } : {}),
    }))

    const fingerprint = JSON.stringify({
      purchaseId: selectedOrder.publicId,
      destLocationId,
      lines: payloadLines,
    })

    if (
      !pendingAttemptRef.current ||
      pendingAttemptRef.current.fingerprint !== fingerprint
    ) {
      pendingAttemptRef.current = {
        fingerprint,
        publicId: generateUuidV7(),
      }
    }

    const publicId = pendingAttemptRef.current.publicId
    setIsSubmitting(true)

    try {
      const receipt = await receivePurchase(
        {
          publicId,
          purchaseId: selectedOrder.publicId,
          destLocationId,
          lines: payloadLines,
        },
        accessToken,
      )

      const metaSnapshot: Record<string, { sku: string; name: string }> = {}
      for (const orderLine of selectedOrder.purchaseLines) {
        metaSnapshot[orderLine.productId] = {
          sku: orderLine.product.internalSku,
          name: orderLine.product.name,
        }
      }

      pendingAttemptRef.current = null
      setLastReceiptProductMeta(metaSnapshot)
      setLastReceipt(receipt)
      setToastMessage(
        `Recepción registrada: ${receipt.picking.pickingNumber} (${selectedOrder.orderNumber})`,
      )
      setSelectedOrderPublicId(null)

      // Refresca órdenes y marca el historial para recargarse si ya se visitó
      void loadOrdersAndLocations(false)
      historyLoadedRef.current = false
      setHistoryPage(1)
    } catch (err) {
      if (
        err instanceof GraphQLRequestError &&
        err.code === 'VAL-001' &&
        err.details?.field === 'doneQty'
      ) {
        setSubmitError({
          code: 'VAL-001',
          title: 'Cantidad inválida',
          message:
            'La cantidad a recibir debe ser un número entero mayor a 0 y no superar las unidades pendientes de la orden.',
          traceId: err.traceId,
          severity: 'warning',
        })
        return
      }
      const mappedError = toHomologatedAppError(
        err,
        'No se pudo registrar la recepción en el servidor. Puedes reintentar de forma segura sin duplicar el ingreso.',
      )
      setSubmitError({
        ...mappedError,
        message: mappedError.message.replace(/\s*\(Campo:\s*doneQty\)/gi, ''),
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {connectionStatus === 'OFFLINE' && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            Estás en modo sin conexión. La recepción contra orden de compra
            requiere conexión activa con el servidor para validar saldos e
            idempotencia.
          </span>
        </div>
      )}

      {loadError && (
        <HomologatedErrorAlert
          error={{ ...loadError, actionLabel: 'Reintentar' }}
          onAction={() => void loadOrdersAndLocations(true)}
          onDismiss={() => setLoadError(null)}
        />
      )}

      {submitError && (
        <HomologatedErrorAlert
          error={submitError}
          onDismiss={() => setSubmitError(null)}
        />
      )}

      {toastMessage && (
        <div
          key={toastMessage}
          role="status"
          className="fixed bottom-16 right-4 z-40 max-w-md overflow-hidden rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-semibold text-emerald-900 shadow-md"
          style={{
            animation: toastClosing
              ? 'karsys-receipt-toast-out 300ms ease-in forwards'
              : 'karsys-receipt-toast-in 320ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
          }}
        >
          <style>
            {
              '@keyframes karsys-receipt-toast-shrink { from { width: 100%; } to { width: 0%; } } @keyframes karsys-receipt-toast-in { from { transform: translateX(calc(100% + 1.5rem)); opacity: 0; } to { transform: translateX(0); opacity: 1; } } @keyframes karsys-receipt-toast-out { from { transform: translateX(0); opacity: 1; } to { transform: translateX(calc(100% + 1.5rem)); opacity: 0; } }'
            }
          </style>
          <div className="relative flex items-center gap-3 overflow-hidden px-4 py-3">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="flex-1">{toastMessage}</span>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Cerrar notificación"
              className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-950"
            >
              <X className="h-4 w-4" />
            </button>
            <div
              aria-hidden="true"
              className="absolute bottom-0 left-0 h-1 bg-emerald-500"
              style={{
                animation: 'karsys-receipt-toast-shrink 5000ms linear forwards',
              }}
            />
          </div>
        </div>
      )}

      {selectedOrder ? (
        <ReceptionOrderScreen
          order={selectedOrder}
          lines={lines}
          sellableLocations={sellableLocations}
          compatibleLocations={compatibleLocations}
          destLocationId={destLocationId}
          onChangeDestLocation={(id) => {
            setDestLocationId(id)
            setSubmitError(null)
          }}
          onUpdateLine={handleUpdateLine}
          onSplitLine={handleSplitLine}
          onRemoveSplitRow={handleRemoveSplitRow}
          errorsByRowKey={lineValidation.errorsByRowKey}
          groupedErrors={lineValidation.groupedErrors}
          totalUnitsToReceive={lineValidation.totalUnitsToReceive}
          canSubmit={canSubmit}
          isSubmitting={isSubmitting}
          loadingPreview={loadingPreview}
          onRefreshPreview={() => void hydratePreviewForOrder(selectedOrder)}
          onBack={handleBackToList}
          onSubmit={handleSubmit}
        />
      ) : viewingPicking ? (
        <ReceptionDetailScreen
          picking={viewingPicking}
          accessToken={accessToken}
          onBack={() => setViewingPicking(null)}
        />
      ) : (
        <>
          {/* Sub-vistas a ancho completo */}
          <div
            role="tablist"
            aria-label="Vistas de recepción de compras"
            className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'PENDIENTES'}
              onClick={() => setSubTab('PENDIENTES')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                subTab === 'PENDIENTES'
                  ? 'bg-[#7A1622] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              Pendientes por recibir ({orders.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'HISTORIAL'}
              onClick={() => setSubTab('HISTORIAL')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                subTab === 'HISTORIAL'
                  ? 'bg-[#7A1622] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              Historial de recepciones
            </button>
          </div>

          {subTab === 'PENDIENTES' && lastReceipt && (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                  <ClipboardList className="h-4 w-4 text-emerald-700" />
                  <span>
                    Comprobante {lastReceipt.picking.pickingNumber} —{' '}
                    {PICKING_STATUS_LABELS[lastReceipt.picking.status] ??
                      lastReceipt.picking.status}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLastReceipt(null)}
                  aria-label="Cerrar resumen de recepción"
                  className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {lastReceipt.differences.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-emerald-200 bg-white">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                      <tr>
                        <th className="px-4 py-2">Repuesto</th>
                        <th className="px-4 py-2 text-right">Ordenado</th>
                        <th className="px-4 py-2 text-right">Previo</th>
                        <th className="px-4 py-2 text-right">Recibido ahora</th>
                        <th className="px-4 py-2 text-right">Faltante</th>
                        <th className="px-4 py-2 text-right">Excedente</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {lastReceipt.differences.map((diff) => {
                        const meta =
                          lastReceiptProductMeta[diff.productId] ??
                          productMetaById.get(diff.productId)
                        return (
                          <tr key={diff.purchaseLineId}>
                            <td className="px-4 py-2">
                              <span className="font-mono font-semibold text-slate-800">
                                {meta?.sku ?? diff.productId}
                              </span>
                              {meta?.name && (
                                <span className="ml-2 text-slate-500">
                                  {meta.name}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2 text-right tabular-nums">
                              {formatQty(diff.orderedQty)}
                            </td>
                            <td className="px-4 py-2 text-right tabular-nums text-slate-500">
                              {formatQty(diff.previouslyReceivedQty)}
                            </td>
                            <td className="px-4 py-2 text-right font-semibold tabular-nums text-emerald-700">
                              {formatQty(diff.receivedNowQty)}
                            </td>
                            <td className="px-4 py-2 text-right tabular-nums text-amber-700">
                              {formatQty(diff.shortageQty)}
                            </td>
                            <td className="px-4 py-2 text-right tabular-nums text-rose-700">
                              {formatQty(diff.excessQty)}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {subTab === 'PENDIENTES' ? (
            <ReceptionOrdersList
              orders={orders}
              loading={loadingOrders}
              onRefresh={() => void loadOrdersAndLocations(true)}
              onSelectOrder={handleSelectOrder}
            />
          ) : (
            <ReceptionHistoryTable
              history={history}
              loading={loadingHistory}
              error={historyError}
              page={historyPage}
              pageSize={historyPageSize}
              hasMore={historyHasMore}
              onPageChange={(nextPage) => {
                setHistoryPage(nextPage)
                void loadHistory(nextPage, historyPageSize)
              }}
              onPageSizeChange={(nextSize) => {
                setHistoryPageSize(nextSize)
                setHistoryPage(1)
                void loadHistory(1, nextSize)
              }}
              onRefresh={() => void loadHistory(historyPage, historyPageSize)}
              onViewDetail={(picking) => setViewingPicking(picking)}
              onDismissError={() => setHistoryError(null)}
            />
          )}
        </>
      )}
    </div>
  )
}
