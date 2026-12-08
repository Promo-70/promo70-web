import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  CheckSquare,
  Clock,
  MapPin,
  PackageCheck,
  RefreshCw,
  Square,
  Truck,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { HomologatedErrorAlert } from '../../common/components/homologated-error-alert'
import { PaymentStatusBadge } from '../../common/components/status-badges'
import type { AppError } from '../../common/types/operational'
import {
  convertUsdToVes,
  formatUsd,
  formatVes,
} from '../../common/utils/currency'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import type { WebOrder, WebOrderStatus } from '../types/operations'

const ORDER_STATUS_LABELS: Record<WebOrderStatus, string> = {
  RESERVADO: 'Reservado',
  PAGO_REPORTADO: 'Pago en Verificación',
  LISTO_PICKING: 'Listo para Preparación',
  EN_PREPARACION: 'En Preparación',
  DESPACHADO: 'Despachado',
  INCIDENCIA_STOCK: 'Incidencia de Stock',
}

const FILTER_OPTIONS: ReadonlyArray<{
  value: 'ALL' | WebOrderStatus
  label: string
}> = [
  { value: 'ALL', label: 'Todos' },
  { value: 'PAGO_REPORTADO', label: 'Pago en Verificación' },
  { value: 'LISTO_PICKING', label: 'Listo para Preparación' },
  { value: 'EN_PREPARACION', label: 'En Preparación' },
  { value: 'DESPACHADO', label: 'Despachado' },
  { value: 'INCIDENCIA_STOCK', label: 'Incidencia de Stock' },
]

function formatChannelLabel(channel: WebOrder['channel']): string {
  return channel === 'Portal B2B' ? 'Taller / Mayorista' : 'Tienda Web'
}

function formatReservationRemaining(minutes: number): string {
  if (minutes <= 0) {
    return 'Cerrada / Despachada'
  }
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return hours > 0 ? `${hours}h ${mins}m restantes` : `${mins} min restantes`
}

/**
 * Pantalla de Bandeja de Pedidos Web, Reservas y Despacho (/admin/ventas/pedidos).
 */
export function OrdersDispatchPage() {
  const { bcvRate, currencyMode } = useBackofficeAuth()
  const {
    orders,
    products,
    stockRows,
    toggleOrderItemPicked,
    dispatchOrder,
    resolveOrderIncidentWithEquivalent,
    resolveOrderIncidentWithTransfer,
  } = useBackofficeData()
  const [searchParams] = useSearchParams()
  const orderParam = searchParams.get('order')
  const fromPos = searchParams.get('from') === 'pos'

  const [statusFilter, setStatusFilter] = useState<'ALL' | WebOrderStatus>(
    'ALL',
  )
  const [selectedOrderId, setSelectedOrderId] = useState<string>(() => {
    if (orderParam) {
      const matched = orders.find((o) => o.orderNumber === orderParam)
      if (matched) {
        return matched.id
      }
    }
    return orders[0]?.id ?? ''
  })
  const [prevOrderParam, setPrevOrderParam] = useState<string | null>(
    orderParam,
  )
  if (orderParam !== prevOrderParam) {
    setPrevOrderParam(orderParam)
    if (orderParam) {
      const matched = orders.find((o) => o.orderNumber === orderParam)
      if (matched) {
        setSelectedOrderId(matched.id)
        setStatusFilter('ALL')
      }
    }
  }

  const [courier, setCourier] = useState('Zoom Encomiendas')
  const [trackingNumber, setTrackingNumber] = useState('')
  const [error, setError] = useState<AppError | null>(null)
  const [incidentActionNote, setIncidentActionNote] = useState<string | null>(
    null,
  )
  const [showEquivalentSelector, setShowEquivalentSelector] = useState(false)
  const [selectedEquivalentSku, setSelectedEquivalentSku] = useState('')

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'ALL') {
      return orders
    }
    return orders.filter((order) => order.status === statusFilter)
  }, [orders, statusFilter])

  const selectedOrder = useMemo(
    () =>
      orders.find((order) => order.id === selectedOrderId) ??
      filteredOrders[0] ??
      null,
    [orders, selectedOrderId, filteredOrders],
  )

  const handleToggleItemPicked = (orderId: string, sku: string) => {
    setError(null)
    toggleOrderItemPicked(orderId, sku)
  }

  const handleDispatch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedOrder) {
      return
    }

    if (selectedOrder.paymentStatus !== 'VERIFIED') {
      setError({
        code: 'PAG-001',
        title: 'Despacho bloqueado por conciliación',
        message:
          'Este pedido aún tiene el pago en verificación. Ningún pedido prepago puede despacharse hasta ser verificado por Caja/Finanzas.',
        severity: 'error',
      })
      return
    }

    const allPicked = selectedOrder.items.every((item) => item.picked)
    if (!allPicked) {
      setError({
        code: 'INV-002',
        title: 'Preparación incompleta',
        message:
          'Debes confirmar la recolección física de todos los productos antes de registrar el despacho.',
        severity: 'warning',
      })
      return
    }

    if (!trackingNumber.trim() && courier !== 'Retiro en Tienda') {
      setError({
        code: 'VAL-001',
        title: 'Número de guía requerido',
        message:
          'Ingresa el número de guía o comprobante de entrega para registrar el despacho.',
        severity: 'warning',
      })
      return
    }

    setError(null)
    dispatchOrder(
      selectedOrder.id,
      courier,
      trackingNumber.trim() || 'RETIRO-TIENDA-CONFIRMADO',
    )
    setTrackingNumber('')
  }

  const isPaymentUnverified =
    selectedOrder !== null && selectedOrder.paymentStatus !== 'VERIFIED'

  const affectedIncidentItem = useMemo(() => {
    if (!selectedOrder || selectedOrder.status !== 'INCIDENCIA_STOCK') {
      return null
    }
    return (
      selectedOrder.items.find(
        (item) => item.sku === selectedOrder.incidentSku,
      ) ??
      selectedOrder.items[0] ??
      null
    )
  }, [selectedOrder])

  const compatibleEquivalents = useMemo(() => {
    if (!affectedIncidentItem) {
      return []
    }
    const original = products.find((p) => p.sku === affectedIncidentItem.sku)
    if (!original) {
      return []
    }
    const sellableBySku = new Map<string, number>()
    for (const row of stockRows) {
      sellableBySku.set(
        row.sku,
        Math.max(0, row.physicalTotal - row.reserved - row.damaged - row.custody),
      )
    }
    const directEqSkus = new Set(original.equivalences.map((eq) => eq.sku))
    const origCategoryPrefix = original.sku.split('-')[0] ?? ''
    const origVehicles = original.compatibleVehicles.toLowerCase()

    return products.filter((p) => {
      if (!p.isActive || p.sku === original.sku) {
        return false
      }
      const sellable = sellableBySku.get(p.sku) ?? p.stockAvailable
      if (sellable < affectedIncidentItem.quantity || sellable <= 0) {
        return false
      }
      const isDirectEq =
        directEqSkus.has(p.sku) ||
        p.equivalences.some((eq) => eq.sku === original.sku)
      const isSameApp =
        p.sku.startsWith(origCategoryPrefix) &&
        origVehicles
          .split(/[,\s/]+/)
          .some(
            (tok) =>
              tok.length > 3 && p.compatibleVehicles.toLowerCase().includes(tok),
          )
      return isDirectEq || isSameApp
    })
  }, [affectedIncidentItem, products, stockRows])

  const effectiveEquivalentSku = compatibleEquivalents.some(
    (p) => p.sku === selectedEquivalentSku,
  )
    ? selectedEquivalentSku
    : (compatibleEquivalents[0]?.sku ?? '')

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          {fromPos && (
            <Link
              to="/admin/ventas/pos"
              className="mb-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#7A1622] hover:text-[#7A1622]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Volver a Punto de Venta</span>
            </Link>
          )}
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Bandeja de Pedidos Web, Reservas y Despacho
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Control de vigencia de reservas, alistamiento en almacén y emisión
            de guías de despacho.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#7A1622] text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {error && (
        <HomologatedErrorAlert
          error={error}
          onDismiss={() => setError(null)}
        />
      )}

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Lista de pedidos */}
        <div className="space-y-3 lg:col-span-2">
          {filteredOrders.map((order) => {
            const selected = selectedOrder?.id === order.id
            const totalVes = convertUsdToVes(order.totalUsd, bcvRate.rate)

            return (
              <button
                key={order.id}
                type="button"
                onClick={() => {
                  setSelectedOrderId(order.id)
                  setError(null)
                }}
                className={`w-full rounded-xl border bg-white p-4 text-left shadow-sm transition-all ${
                  selected
                    ? 'border-[#7A1622] ring-2 ring-[#7A1622]/15'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-slate-900">
                    {order.orderNumber}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                      order.status === 'INCIDENCIA_STOCK'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {ORDER_STATUS_LABELS[order.status]}
                  </span>
                </div>

                <p className="mt-1.5 text-sm font-bold text-slate-900">
                  {order.customerName}
                </p>
                <p className="text-[11px] font-medium text-[#0D9488]">
                  {formatChannelLabel(order.channel)}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                  <PaymentStatusBadge status={order.paymentStatus} />

                  <div className="text-right tabular-nums">
                    {(currencyMode === 'USD' || currencyMode === 'DUAL') && (
                      <span className="font-bold text-slate-900">
                        {formatUsd(order.totalUsd)}
                      </span>
                    )}
                    {(currencyMode === 'VES' || currencyMode === 'DUAL') && (
                      <span className="ml-1.5 text-[11px] font-semibold text-[#0D9488]">
                        ({formatVes(totalVes)})
                      </span>
                    )}
                  </div>
                </div>

                {order.reservationMinutesLeft > 0 && (
                  <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-amber-700">
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      Reserva activa:{' '}
                      {formatReservationRemaining(order.reservationMinutesLeft)}
                    </span>
                  </div>
                )}
              </button>
            )
          })}

          {filteredOrders.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
              No hay pedidos en este estado.
            </div>
          )}
        </div>

        {/* Detalle de Hoja de Picking y Despacho */}
        <div className="lg:col-span-3">
          {selectedOrder ? (
            <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#7A1622]">
                      {selectedOrder.orderNumber}
                    </span>
                    <PaymentStatusBadge status={selectedOrder.paymentStatus} />
                  </div>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">
                    {selectedOrder.customerName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Canal: {formatChannelLabel(selectedOrder.channel)} · Estado:{' '}
                    {ORDER_STATUS_LABELS[selectedOrder.status]}
                  </p>
                </div>

                <div className="text-right tabular-nums">
                  <p className="text-lg font-bold text-slate-900">
                    {formatUsd(selectedOrder.totalUsd)}
                  </p>
                  <p className="text-xs font-semibold text-[#0D9488]">
                    {formatVes(
                      convertUsdToVes(selectedOrder.totalUsd, bcvRate.rate),
                    )}
                  </p>
                </div>
              </div>

              {selectedOrder.status === 'INCIDENCIA_STOCK' && (
                <div
                  role="status"
                  className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div className="space-y-1">
                      <p className="font-bold text-amber-900">
                        Incidencia de Stock — Venta Presencial Consolidada
                      </p>
                      <p className="leading-snug text-amber-900">
                        {selectedOrder.incidentNote ??
                          'El inventario reservado fue entregado en mostrador durante contingencia offline. Seleccione una solución post-venta para el cliente web.'}
                      </p>
                      {affectedIncidentItem && (
                        <p className="mt-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 font-semibold text-red-900">
                          Artículo afectado:{' '}
                          <span className="font-mono">
                            {affectedIncidentItem.sku}
                          </span>{' '}
                          — {affectedIncidentItem.name} (0 disponibles en
                          almacén local)
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowEquivalentSelector((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3 py-1.5 font-semibold text-white hover:bg-[#0B7D72]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Asignar equivalente en stock</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        resolveOrderIncidentWithTransfer(selectedOrder.id)
                        setShowEquivalentSelector(false)
                        setIncidentActionNote(
                          `Traslado interno registrado para ${selectedOrder.orderNumber}: Reposición solicitada a Almacén B.`,
                        )
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100/60"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      <span>Solicitar traslado de almacén</span>
                    </button>

                    <Link
                      to={`/admin/finanzas/facturacion?order=${encodeURIComponent(selectedOrder.orderNumber)}&action=credit_note`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#7A1622] bg-white px-3 py-1.5 font-semibold text-[#7A1622] hover:bg-[#7A1622]/5"
                    >
                      Emitir Nota de Crédito / Reembolso →
                    </Link>
                  </div>

                  {showEquivalentSelector && affectedIncidentItem && (
                    <div className="space-y-2 rounded-lg border border-[#0D9488]/30 bg-white p-3">
                      <p className="font-semibold text-slate-800">
                        Seleccionar repuesto equivalente con stock disponible:
                      </p>
                      {compatibleEquivalents.length === 0 ? (
                        <p className="text-slate-600">
                          No hay equivalentes compatibles con stock suficiente en
                          este momento.
                        </p>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Seleccionar equivalente en stock"
                            value={effectiveEquivalentSku}
                            onChange={(e) =>
                              setSelectedEquivalentSku(e.target.value)
                            }
                            className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0D9488] focus:outline-none"
                          >
                            {compatibleEquivalents.map((eq) => {
                              const row = stockRows.find(
                                (r) => r.sku === eq.sku,
                              )
                              const available = row
                                ? Math.max(
                                    0,
                                    row.physicalTotal -
                                      row.reserved -
                                      row.damaged -
                                      row.custody,
                                  )
                                : eq.stockAvailable
                              return (
                                <option key={eq.sku} value={eq.sku}>
                                  {eq.sku} — {eq.name} ({available} uds ·{' '}
                                  {formatUsd(eq.priceUsd)})
                                </option>
                              )
                            })}
                          </select>
                          <button
                            type="button"
                            disabled={!effectiveEquivalentSku}
                            onClick={() => {
                              if (!effectiveEquivalentSku) {
                                return
                              }
                              resolveOrderIncidentWithEquivalent(
                                selectedOrder.id,
                                affectedIncidentItem.sku,
                                effectiveEquivalentSku,
                              )
                              setShowEquivalentSelector(false)
                              setIncidentActionNote(
                                `Reemplazo confirmado en ${selectedOrder.orderNumber}: ${affectedIncidentItem.sku} → ${effectiveEquivalentSku}. Pedido pasado a Listo para Preparación.`,
                              )
                            }}
                            className="rounded-lg bg-[#7A1622] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#61111B] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            Confirmar Reemplazo
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {incidentActionNote && (
                    <p className="rounded-lg border border-[#0D9488]/30 bg-white px-3 py-2 text-[11px] font-medium text-[#0D9488]">
                      {incidentActionNote}
                    </p>
                  )}
                </div>
              )}

              {selectedOrder.status !== 'INCIDENCIA_STOCK' &&
                (selectedOrder.incidentNote || incidentActionNote) && (
                  <div
                    role="status"
                    className="rounded-xl border border-[#0D9488]/30 bg-[#0D9488]/5 px-4 py-2.5 text-xs font-medium text-[#0D9488]"
                  >
                    {selectedOrder.incidentNote ?? incidentActionNote}
                  </div>
                )}

              {isPaymentUnverified && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <p className="font-medium leading-snug">
                      Pago pendiente de verificación por Caja. El despacho
                      permanecerá bloqueado hasta que Finanzas confirme el
                      abono.
                    </p>
                  </div>
                  <Link
                    to="/admin/finanzas/caja"
                    className="shrink-0 font-bold text-[#7A1622] hover:underline"
                  >
                    Ir a Caja y Conciliación →
                  </Link>
                </div>
              )}

              {/* Hoja de Picking Interna */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <PackageCheck className="h-4 w-4 text-[#7A1622]" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Hoja de Preparación en Almacén (Ubicación Física)
                  </h3>
                </div>

                <div className="space-y-2">
                  {selectedOrder.items.map((item) => {
                    const isAffectedOutOfStock =
                      selectedOrder.status === 'INCIDENCIA_STOCK' &&
                      affectedIncidentItem?.sku === item.sku

                    return (
                      <div
                        key={item.sku}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-xs transition-colors ${
                          isAffectedOutOfStock
                            ? 'border-red-300 bg-red-50/70'
                            : item.picked
                              ? 'border-[#0D9488]/35 bg-[#0D9488]/5'
                              : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-slate-900">
                              {item.sku}
                            </span>
                            <span className="rounded bg-white px-1.5 py-0.5 font-bold text-slate-800 shadow-sm">
                              Cant: {item.quantity}
                            </span>
                            {isAffectedOutOfStock && (
                              <span className="rounded bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-800">
                                Sin stock · Entregado en mostrador
                              </span>
                            )}
                          </div>
                          <p className="font-medium text-slate-700">
                            {item.name}
                          </p>
                          <p className="flex items-center gap-1 font-semibold text-[#7A1622]">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span>{item.location}</span>
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={
                            selectedOrder.status === 'DESPACHADO' ||
                            isAffectedOutOfStock
                          }
                          onClick={() =>
                            handleToggleItemPicked(selectedOrder.id, item.sku)
                          }
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                            item.picked
                              ? 'bg-[#0D9488] text-white'
                              : 'border border-slate-300 bg-white text-slate-700 hover:border-[#7A1622] hover:text-[#7A1622]'
                          }`}
                        >
                          {item.picked ? (
                            <>
                              <CheckSquare className="h-4 w-4" />
                              <span>Recolectado</span>
                            </>
                          ) : (
                            <>
                              <Square className="h-4 w-4" />
                              <span>Confirmar Preparación</span>
                            </>
                          )}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Registro de Despacho */}
              {selectedOrder.status === 'DESPACHADO' ? (
                <div className="rounded-xl border border-[#0D9488]/30 bg-[#0D9488]/10 p-4 text-xs text-slate-800">
                  <p className="font-bold text-[#0D9488]">
                    Despacho registrado exitosamente
                  </p>
                  <p className="mt-1">
                    Empresa / Modalidad:{' '}
                    <strong>{selectedOrder.courier}</strong> · Guía:{' '}
                    <strong className="font-mono">
                      {selectedOrder.trackingNumber}
                    </strong>
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={handleDispatch}
                  className={`space-y-3 border-t border-slate-200 pt-4 ${
                    isPaymentUnverified ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 text-[#0D9488]" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Registro de Despacho y Guía
                    </h3>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-slate-700">
                        Empresa / Modalidad
                      </span>
                      <select
                        disabled={isPaymentUnverified}
                        value={courier}
                        onChange={(e) => setCourier(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7A1622] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
                      >
                        <option value="Zoom Encomiendas">
                          Zoom Encomiendas
                        </option>
                        <option value="MRW">MRW</option>
                        <option value="Tealca">Tealca</option>
                        <option value="Delivery Local">Delivery Local</option>
                        <option value="Retiro en Tienda">
                          Retiro en Tienda
                        </option>
                      </select>
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="font-semibold text-slate-700">
                        Número de guía / referencia
                      </span>
                      <input
                        type="text"
                        disabled={isPaymentUnverified}
                        value={trackingNumber}
                        onChange={(e) => setTrackingNumber(e.target.value)}
                        placeholder="Ej. ZM-9048112"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={isPaymentUnverified}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B] disabled:cursor-not-allowed"
                  >
                    <Truck className="h-4 w-4" />
                    <span>Registrar Despacho</span>
                  </button>
                </form>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
