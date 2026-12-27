import { ArrowLeft, ClipboardList } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  getPurchaseOrderDetail,
  type BackendIncomingStockPicking,
  type BackendPurchaseOrder,
} from '../../../common/api/domains/inventory-api'
import { toHomologatedAppError } from '../../../common/api/graphql-client'
import { HomologatedErrorAlert } from '../../../common/components/homologated-error-alert'
import type { AppError } from '../../../common/types/operational'
import {
  formatDateTime,
  formatQty,
  PICKING_STATUS_LABELS,
  STATUS_BADGE_MAP,
} from './reception-utils'

export interface ReceptionDetailScreenProps {
  picking: BackendIncomingStockPicking
  accessToken: string | null
  onBack: () => void
}

/**
 * Pantalla completa de solo lectura con el detalle de una recepción y las líneas de su orden de compra.
 */
export function ReceptionDetailScreen({
  picking,
  accessToken,
  onBack,
}: ReceptionDetailScreenProps) {
  const [orderDetail, setOrderDetail] = useState<BackendPurchaseOrder | null>(
    null,
  )
  const [loading, setLoading] = useState(Boolean(picking.purchase?.publicId))
  const [error, setError] = useState<AppError | null>(null)

  const purchasePublicId = picking.purchase?.publicId ?? null

  useEffect(() => {
    if (!purchasePublicId) {
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    getPurchaseOrderDetail(purchasePublicId, accessToken)
      .then((detail) => {
        if (!cancelled) {
          setOrderDetail(detail)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            toHomologatedAppError(
              err,
              'No se pudo cargar el detalle de la orden de compra asociada.',
            ),
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [purchasePublicId, accessToken])

  const receivedInPickingByProduct = useMemo(() => {
    const map = new Map<string, number>()
    for (const move of picking.stockMoves) {
      const qty = Number(move.doneQty) || 0
      map.set(move.productId, (map.get(move.productId) ?? 0) + qty)
    }
    return map
  }, [picking.stockMoves])

  const totalUnitsInPicking = useMemo(
    () =>
      picking.stockMoves.reduce(
        (acc, move) => acc + (Number(move.doneQty) || 0),
        0,
      ),
    [picking.stockMoves],
  )

  const orderStatusBadge =
    orderDetail &&
    (orderDetail.status === 'APPROVED' ||
      orderDetail.status === 'PARTIALLY_RECEIVED')
      ? STATUS_BADGE_MAP[orderDetail.status]
      : null

  return (
    <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#7A1622] hover:bg-white hover:text-[#7A1622]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver al historial</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <ClipboardList className="h-5 w-5 text-[#7A1622]" />
            <h2 className="font-mono text-lg font-bold text-slate-900">
              {picking.pickingNumber}
            </h2>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              {PICKING_STATUS_LABELS[picking.status] ?? picking.status}
            </span>
          </div>
        </div>

        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          {formatQty(String(totalUnitsInPicking))} uds ingresadas en esta acta
        </span>
      </div>

      {/* Resumen cabecera */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Orden de Compra
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-slate-900">
              {picking.purchase?.orderNumber ?? '—'}
            </span>
            {orderStatusBadge && (
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${orderStatusBadge.className}`}
              >
                {orderStatusBadge.label}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Proveedor
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {picking.purchase?.supplier.name ?? '—'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Ubicación destino
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {picking.destLocation.code} — {picking.destLocation.name}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Fecha de recepción
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {formatDateTime(picking.completedAt ?? picking.createdAt)}
          </p>
        </div>
      </div>

      {error && (
        <HomologatedErrorAlert
          error={error}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Tabla de detalle de la orden y cantidades recibidas */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-4 py-2.5">Repuesto</th>
              <th className="px-4 py-2.5 text-right">Ordenado (OC)</th>
              <th className="px-4 py-2.5 text-right">En esta recepción</th>
              <th className="px-4 py-2.5 text-right">Recibido acumulado</th>
              <th className="px-4 py-2.5 text-right">Pendiente</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {loading ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  Cargando detalle de la orden de compra...
                </td>
              </tr>
            ) : orderDetail && orderDetail.purchaseLines.length > 0 ? (
              orderDetail.purchaseLines.map((line) => {
                const ordered = Number(line.orderedQty) || 0
                const receivedTotal = Number(line.receivedQty) || 0
                const pending = Math.max(0, ordered - receivedTotal)
                const inThisPicking =
                  receivedInPickingByProduct.get(line.productId) ?? 0
                return (
                  <tr key={line.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono text-[11px] font-semibold text-slate-800">
                        {line.product.internalSku}
                      </p>
                      <p className="text-slate-600">{line.product.name}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatQty(line.orderedQty)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">
                      {inThisPicking > 0
                        ? `+${formatQty(String(inThisPicking))}`
                        : '0'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatQty(line.receivedQty)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatQty(String(pending))}
                    </td>
                  </tr>
                )
              })
            ) : (
              picking.stockMoves.map((move) => (
                <tr key={move.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-slate-700">
                    Producto #{move.productId}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-400">—</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">
                    +{formatQty(move.doneQty)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-400">—</td>
                  <td className="px-4 py-3 text-right text-slate-400">—</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
