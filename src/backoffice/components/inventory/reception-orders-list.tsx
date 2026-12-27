import { PackageCheck, PackagePlus, RefreshCw } from 'lucide-react'
import type { BackendPurchaseOrder } from '../../../common/api/domains/inventory-api'
import { formatDateTime, formatQty, STATUS_BADGE_MAP } from './reception-utils'

export interface ReceptionOrdersListProps {
  orders: ReadonlyArray<BackendPurchaseOrder>
  loading: boolean
  onRefresh: () => void
  onSelectOrder: (order: BackendPurchaseOrder) => void
}

/**
 * Bandeja a ancho completo de órdenes de compra pendientes de recepción (APPROVED / PARTIALLY_RECEIVED).
 */
export function ReceptionOrdersList({
  orders,
  loading,
  onRefresh,
  onSelectOrder,
}: ReceptionOrdersListProps) {
  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <PackagePlus className="h-4 w-4 text-[#7A1622]" />
          <h2 className="text-sm font-bold text-slate-900">
            Órdenes de Compra Pendientes de Recepción
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
            {orders.length} orden(es)
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-4 py-2.5">N° Orden</th>
              <th className="px-4 py-2.5">Proveedor</th>
              <th className="px-4 py-2.5">Estado</th>
              <th className="px-4 py-2.5 text-right">Líneas</th>
              <th className="px-4 py-2.5 text-right">Unidades pendientes</th>
              <th className="px-4 py-2.5 text-right">Total OC</th>
              <th className="px-4 py-2.5">Fecha</th>
              <th className="px-4 py-2.5 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {loading && orders.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  Cargando órdenes de compra...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  No hay órdenes de compra aprobadas o parcialmente recibidas.
                </td>
              </tr>
            ) : (
              orders.map((order) => {
                const pendingUnits = order.purchaseLines.reduce((acc, line) => {
                  const ordered = Number(line.orderedQty) || 0
                  const received = Number(line.receivedQty) || 0
                  return acc + Math.max(0, ordered - received)
                }, 0)
                const badge =
                  order.status === 'APPROVED' ||
                  order.status === 'PARTIALLY_RECEIVED'
                    ? STATUS_BADGE_MAP[order.status]
                    : null

                return (
                  <tr
                    key={order.publicId}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">
                      {order.orderNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {order.supplier.name}
                    </td>
                    <td className="px-4 py-3">
                      {badge && (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                      {order.purchaseLines.length}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatQty(String(pendingUnits))}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      ${order.totalUsd}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {order.purchaseLines.length === 0 || pendingUnits <= 0 ? (
                        <span
                          title="Esta orden no tiene líneas ni unidades pendientes por recibir"
                          className="inline-flex cursor-not-allowed items-center rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-400"
                        >
                          Sin saldo
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectOrder(order)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B]"
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          <span>Recibir</span>
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
