import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  FileWarning,
  MessageCircle,
  Package,
  ShieldAlert,
  Truck,
  Upload,
  X,
  XCircle,
} from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { buildWhatsAppUrl } from '../../shared/data/mock-business'
import type {
  ClientOrder,
  OrderStatus,
  PaymentVerificationStatus,
} from '../../shared/types/client-portal'
import {
  generateIdempotencyKey,
  validateReceiptFile,
} from '../../shared/utils/file-validators'
import {
  formatDateVe,
  formatUsd,
  formatVes,
} from '../../shared/utils/formatters'
import { ClientPortalShell } from '../components/client-portal-shell'
import { useClientSession } from '../context/use-client-session'

const REFERENCE_NOW_MS = new Date('2026-11-29T12:00:00Z').getTime()

type OrderFilterTab = 'ALL' | 'ACTIVE' | 'DELIVERED' | 'CANCELLED'

const ORDER_STATUS_LABELS: Record<
  OrderStatus,
  { label: string; className: string }
> = {
  RECIBIDO: {
    label: 'Recibido',
    className:
      'border-brand-secondary/35 bg-brand-secondary/10 text-brand-secondary',
  },
  ENVIADO: {
    label: 'Enviado',
    className: 'border-brand-primary/35 bg-brand-primary/10 text-brand-primary',
  },
  ENTREGADO: {
    label: 'Entregado',
    className: 'border-brand-secondary bg-brand-secondary text-brand-white',
  },
  CANCELADO: {
    label: 'Cancelado',
    className: 'border-brand-silver/40 bg-brand-silver/15 text-brand-black/60',
  },
}

const PAYMENT_STATUS_LABELS: Record<PaymentVerificationStatus, string> = {
  REPORTADO_PENDIENTE: 'Reportado, pendiente de verificación',
  VERIFICADO: 'Pago verificado',
  RECHAZADO: 'Pago rechazado',
}

interface OrdersLocationState {
  orderCreatedMessage?: string
}

/**
 * Vista «Mis pedidos»: seguimiento de estados, cancelación previa a verificación
 * y solicitud de garantía o devolución con evidencia (UI-WEB-004, 005, 006).
 */
export function OrdersPage() {
  const { orders, cancelOrder, submitWarrantyClaim } = useClientSession()
  const location = useLocation()
  const locationState = location.state as OrdersLocationState | null

  const [filterTab, setFilterTab] = useState<OrderFilterTab>('ALL')
  const [banner, setBanner] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(
    locationState?.orderCreatedMessage
      ? { type: 'success', message: locationState.orderCreatedMessage }
      : null,
  )

  // Estado de modal de confirmación de cancelación (UI-WEB-005)
  const [confirmCancelOrder, setConfirmCancelOrder] =
    useState<ClientOrder | null>(null)
  const [cancelKey, setCancelKey] = useState<string>('')

  // Estado de formulario de garantía (UI-WEB-006)
  const [warrantyOrder, setWarrantyOrder] = useState<ClientOrder | null>(null)
  const [claimQuantity, setClaimQuantity] = useState<string>('1')
  const [claimReason, setClaimReason] = useState<string>('')
  const [claimPhoto, setClaimPhoto] = useState<File | null>(null)
  const [claimError, setClaimError] = useState<string | null>(null)

  const activeCount = orders.filter(
    (o) => o.status === 'RECIBIDO' || o.status === 'ENVIADO',
  ).length
  const deliveredCount = orders.filter((o) => o.status === 'ENTREGADO').length
  const cancelledCount = orders.filter((o) => o.status === 'CANCELADO').length

  const filteredOrders = orders.filter((order) => {
    if (filterTab === 'ACTIVE') {
      return order.status === 'RECIBIDO' || order.status === 'ENVIADO'
    }
    if (filterTab === 'DELIVERED') {
      return order.status === 'ENTREGADO'
    }
    if (filterTab === 'CANCELLED') {
      return order.status === 'CANCELADO'
    }
    return true
  })

  const handleOpenCancel = (order: ClientOrder) => {
    setConfirmCancelOrder(order)
    setCancelKey(generateIdempotencyKey())
  }

  const handleConfirmCancel = () => {
    if (!confirmCancelOrder) return
    const result = cancelOrder(confirmCancelOrder.publicId, cancelKey)
    setBanner({
      type: result.ok ? 'success' : 'error',
      message: result.message,
    })
    setConfirmCancelOrder(null)
  }

  const handleWarrantyPhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    const validation = validateReceiptFile(file)
    if (!validation.ok) {
      setClaimPhoto(null)
      setClaimError(validation.message ?? 'Archivo de evidencia inválido.')
      return
    }
    setClaimPhoto(file)
    setClaimError(null)
  }

  const handleWarrantySubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!warrantyOrder) return

    const qty = Number.parseInt(claimQuantity, 10)
    const maxPurchased = warrantyOrder.items.reduce(
      (sum, item) => sum + item.quantity,
      0,
    )

    if (!Number.isFinite(qty) || qty <= 0 || qty > maxPurchased) {
      setClaimError(
        `SC-002: La cantidad debe estar entre 1 y ${maxPurchased} unidad(es) comprada(s).`,
      )
      return
    }
    if (!claimReason.trim()) {
      setClaimError('VAL-001: Describe el motivo declarado del reclamo.')
      return
    }
    const photoCheck = validateReceiptFile(claimPhoto)
    if (!photoCheck.ok) {
      setClaimError(
        photoCheck.message ?? 'Debes adjuntar una fotografía de evidencia.',
      )
      return
    }

    const result = submitWarrantyClaim({
      orderPublicId: warrantyOrder.publicId,
      quantity: qty,
      declaredReason: claimReason,
      evidenceFileName: claimPhoto?.name ?? 'evidencia.jpg',
    })

    if (!result.ok) {
      setClaimError(result.message)
      return
    }

    setBanner({ type: 'success', message: result.message })
    setWarrantyOrder(null)
    setClaimQuantity('1')
    setClaimReason('')
    setClaimPhoto(null)
    setClaimError(null)
  }

  return (
    <ClientPortalShell
      eyebrow="Portal del cliente"
      title="Mis pedidos"
      subtitle="Consulta el estado de tus órdenes, verifica la tasa congelada de cada compra y gestiona cancelaciones o garantías."
    >
      <div className="space-y-6">
        {/* Resumen rápido en 3 indicadores */}
        <section
          aria-label="Resumen de pedidos"
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div className="flex items-center gap-4 rounded-3xl border border-brand-silver/30 bg-brand-white p-5 shadow-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-primary/10 text-brand-primary">
              <Package className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-silver">
                Total de pedidos
              </p>
              <p className="text-2xl font-bold text-brand-black">
                {orders.length}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-3xl border border-brand-silver/30 bg-brand-white p-5 shadow-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-secondary/10 text-brand-secondary">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-silver">
                En curso / Enviados
              </p>
              <p className="text-2xl font-bold text-brand-black">
                {activeCount}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-3xl border border-brand-silver/30 bg-brand-white p-5 shadow-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-black text-brand-white">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-silver">
                Entregados
              </p>
              <p className="text-2xl font-bold text-brand-black">
                {deliveredCount}
              </p>
            </div>
          </div>
        </section>

        {/* Notificación de estado */}
        {banner ? (
          <div
            role={banner.type === 'success' ? 'status' : 'alert'}
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-xs font-semibold ${
              banner.type === 'success'
                ? 'border-brand-secondary/35 bg-brand-secondary/10 text-brand-secondary'
                : 'border-brand-primary/35 bg-brand-primary/10 text-brand-primary'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {banner.type === 'success' ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={() => setBanner(null)}
              className="rounded-full p-0.5 opacity-75 hover:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Confirmación explícita de cancelación (UI-WEB-005) */}
        {confirmCancelOrder ? (
          <div
            role="dialog"
            aria-label="Confirmar cancelación de pedido"
            className="rounded-3xl border border-brand-primary/40 bg-brand-primary/5 p-6 shadow-md"
          >
            <h2 className="text-base font-bold text-brand-primary">
              ¿Deseas cancelar el pedido {confirmCancelOrder.orderNumber}?
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-brand-black/80">
              Al confirmar la cancelación, el pedido pasará a estado{' '}
              <strong>Cancelado</strong>, se liberarán automáticamente las
              unidades reservadas y se invalidará el pago pendiente de
              verificación.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="rounded-full bg-brand-primary px-5 py-2 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
              >
                Confirmar cancelación
              </button>
              <button
                type="button"
                onClick={() => setConfirmCancelOrder(null)}
                className="rounded-full border border-brand-silver/50 bg-brand-white px-5 py-2 text-xs font-bold uppercase tracking-wider text-brand-black transition-colors hover:border-brand-black"
              >
                No, mantener pedido
              </button>
            </div>
          </div>
        ) : null}

        {/* Formulario de garantía o devolución (UI-WEB-006) */}
        {warrantyOrder ? (
          <form
            onSubmit={handleWarrantySubmit}
            noValidate
            className="space-y-4 rounded-3xl border border-brand-secondary/40 bg-brand-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-brand-silver/20 pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-secondary">
                  Postventa y garantía
                </p>
                <h2 className="text-base font-bold text-brand-black">
                  Solicitar garantía o devolución — {warrantyOrder.orderNumber}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWarrantyOrder(null)
                  setClaimError(null)
                }}
                className="rounded-full p-1.5 text-brand-silver transition-colors hover:bg-brand-silver/15 hover:text-brand-black"
                aria-label="Cerrar formulario de garantía"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {claimError ? (
              <p
                role="alert"
                className="rounded-2xl border border-brand-primary/35 bg-brand-primary/10 p-3.5 text-xs font-semibold text-brand-primary"
              >
                {claimError}
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="claim-quantity"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                >
                  Cantidad a reclamar *
                </label>
                <input
                  id="claim-quantity"
                  type="number"
                  min={1}
                  value={claimQuantity}
                  onChange={(e) => setClaimQuantity(e.target.value)}
                  className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:bg-brand-white focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="claim-reason"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                >
                  Motivo declarado *
                </label>
                <input
                  id="claim-reason"
                  type="text"
                  value={claimReason}
                  onChange={(e) => setClaimReason(e.target.value)}
                  placeholder="Ej. Fuga en el sello al instalar"
                  className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:bg-brand-white focus:outline-none"
                />
              </div>
            </div>

            <label htmlFor="claim-photo" className="block cursor-pointer">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black">
                Fotografía de evidencia (JPG o PNG, máx. 5 MB) *
              </span>
              <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-brand-silver/45 bg-brand-silver/5 p-3.5 transition-colors hover:border-brand-secondary">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-white text-brand-secondary shadow-sm">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 truncate text-xs font-semibold text-brand-black">
                  {claimPhoto
                    ? `Evidencia adjunta: ${claimPhoto.name}`
                    : 'Haz clic para seleccionar fotografía de evidencia'}
                </span>
              </div>
              <input
                id="claim-photo"
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                onChange={handleWarrantyPhotoChange}
                className="sr-only"
              />
            </label>

            <div className="px-1">
              <button
                type="submit"
                className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
              >
                <span className="skew-x-12">Enviar solicitud de garantía</span>
              </button>
            </div>
          </form>
        ) : null}

        {/* Barra de filtros por estado */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'ALL', label: 'Todos', count: orders.length },
                { id: 'ACTIVE', label: 'En curso', count: activeCount },
                { id: 'DELIVERED', label: 'Entregados', count: deliveredCount },
                { id: 'CANCELLED', label: 'Cancelados', count: cancelledCount },
              ] as const
            ).map((tab) => {
              const active = filterTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-brand-black text-brand-white'
                      : 'border border-brand-silver/40 bg-brand-white text-brand-black/75 hover:border-brand-black hover:text-brand-black'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] ${active ? 'text-brand-silver' : 'text-brand-black/50'}`}
                  >
                    {tab.count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Listado de pedidos */}
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const statusCfg = ORDER_STATUS_LABELS[order.status]
            const canCancel =
              order.status !== 'CANCELADO' &&
              order.paymentStatus !== 'VERIFICADO'
            const isVerifiedActive =
              order.status !== 'CANCELADO' &&
              order.paymentStatus === 'VERIFICADO'
            const isDelivered = order.status === 'ENTREGADO'
            const isWarrantyActive =
              isDelivered &&
              order.warrantyExpiresAt !== undefined &&
              new Date(order.warrantyExpiresAt).getTime() >= REFERENCE_NOW_MS

            return (
              <article
                key={order.publicId}
                className="overflow-hidden rounded-3xl border border-brand-silver/30 bg-brand-white p-5 shadow-sm transition-all hover:border-brand-primary/35 hover:shadow-md sm:p-6"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-brand-silver/20 pb-4 sm:flex-row sm:items-start">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                        <Package className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <h2 className="text-base font-bold tracking-tight text-brand-black">
                        {order.orderNumber}
                      </h2>
                      <span
                        className={`rounded-full border px-3 py-0.5 text-[11px] font-bold ${statusCfg.className}`}
                      >
                        {statusCfg.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-brand-black/65">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-brand-silver" aria-hidden="true" />
                        Registrado el {formatDateVe(order.createdAt)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-brand-silver" aria-hidden="true" />
                        Actualizado {formatDateVe(order.statusUpdatedAt)}
                      </span>
                      <span>
                        Pago:{' '}
                        <strong className="text-brand-black">
                          {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                        </strong>{' '}
                        (Ref. {order.paymentReference})
                      </span>
                    </div>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-lg font-bold text-brand-black">
                      {formatUsd(order.totalUsd)}
                    </p>
                    <p className="text-xs font-semibold text-brand-secondary">
                      {formatVes(order.totalVes)}
                    </p>
                    <p className="text-[11px] text-brand-silver">
                      Tasa congelada: {formatVes(order.frozenRateVesPerUsd)}
                    </p>
                  </div>
                </div>

                {/* Ítems del pedido */}
                <ul className="mt-4 space-y-2 rounded-2xl bg-brand-silver/10 p-4 text-xs">
                  {order.items.map((item) => (
                    <li
                      key={item.part.publicId}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="text-brand-black/85">
                        <strong className="mr-1.5 rounded-md bg-brand-white px-2 py-0.5 text-brand-primary shadow-sm">
                          {item.quantity}x
                        </strong>
                        <span className="font-semibold text-brand-black">
                          {item.part.name}
                        </span>{' '}
                        <span className="text-brand-silver">
                          ({item.part.code})
                        </span>
                      </span>
                      <span className="font-bold text-brand-black">
                        {formatUsd(item.unitPriceUsd)} c/u
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Reclamos de garantía asociados (motivo declarado vs dictamen técnico, RN-12) */}
                {order.claims.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    {order.claims.map((claim) => (
                      <div
                        key={claim.publicId}
                        className="rounded-2xl border border-brand-secondary/30 bg-brand-secondary/5 p-4 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-brand-secondary">
                            Reclamo de garantía ({claim.quantity} unidad/es)
                          </span>
                          <span className="rounded-full bg-brand-secondary px-2.5 py-0.5 text-[10px] font-bold uppercase text-brand-white">
                            {claim.status === 'EN_REVISION'
                              ? 'En revisión'
                              : 'Resuelto'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-brand-black">
                          <strong>Motivo declarado:</strong>{' '}
                          {claim.declaredReason}
                        </p>
                        {claim.technicalVerdict ? (
                          <p className="mt-1 text-brand-black">
                            <strong>Dictamen técnico aprobado:</strong>{' '}
                            {claim.technicalVerdict}
                          </p>
                        ) : null}
                        {claim.creditNoteCode &&
                        claim.creditNoteUsd &&
                        claim.creditNoteVes ? (
                          <p className="mt-1 font-semibold text-brand-primary">
                            Nota de crédito {claim.creditNoteCode}:{' '}
                            {formatUsd(claim.creditNoteUsd)} /{' '}
                            {formatVes(claim.creditNoteVes)} (tasa original)
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Acciones disponibles por estado */}
                <div className="mt-4 flex flex-wrap items-center gap-2.5 pt-1">
                  {canCancel ? (
                    <button
                      type="button"
                      onClick={() => handleOpenCancel(order)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-brand-primary/50 bg-brand-primary/5 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-primary transition-colors hover:bg-brand-primary hover:text-brand-white"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancelar pedido
                    </button>
                  ) : null}

                  {isVerifiedActive ? (
                    <a
                      href={buildWhatsAppUrl(
                        `Hola Karsys, deseo solicitar la anulación administrativa del pedido verificado ${order.orderNumber}.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-brand-silver/45 bg-brand-white px-4 py-1.5 text-xs font-semibold text-brand-black transition-colors hover:border-brand-secondary hover:text-brand-secondary"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Solicitar anulación al negocio
                    </a>
                  ) : null}

                  {isDelivered && isWarrantyActive ? (
                    <button
                      type="button"
                      onClick={() => {
                        setWarrantyOrder(order)
                        setClaimError(null)
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-brand-secondary px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-opacity hover:opacity-90"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      Solicitar garantía o devolución
                    </button>
                  ) : null}

                  {isDelivered && !isWarrantyActive ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-silver/15 px-3 py-1 text-xs font-medium text-brand-black/65">
                      <FileWarning className="h-3.5 w-3.5 text-brand-silver" aria-hidden="true" />
                      SC-001: Plazo de cobertura de garantía vencido
                    </span>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </ClientPortalShell>
  )
}
