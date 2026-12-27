import {
  ChevronLeft,
  ChevronRight,
  Eye,
  History,
  RefreshCw,
} from 'lucide-react'
import type { BackendIncomingStockPicking } from '../../../common/api/domains/inventory-api'
import { HomologatedErrorAlert } from '../../../common/components/homologated-error-alert'
import type { AppError } from '../../../common/types/operational'
import {
  formatDateTime,
  formatQty,
  PICKING_STATUS_LABELS,
} from './reception-utils'

export type HistoryPageSize = 10 | 20 | 50

export interface ReceptionHistoryTableProps {
  history: ReadonlyArray<BackendIncomingStockPicking>
  loading: boolean
  error: AppError | null
  page: number
  pageSize: HistoryPageSize
  hasMore: boolean
  onPageChange: (page: number) => void
  onPageSizeChange: (size: HistoryPageSize) => void
  onRefresh: () => void
  onViewDetail: (picking: BackendIncomingStockPicking) => void
  onDismissError: () => void
}

/**
 * Tabla a ancho completo con el historial real de recepciones de compra (paginado con skip/take).
 */
export function ReceptionHistoryTable({
  history,
  loading,
  error,
  page,
  pageSize,
  hasMore,
  onPageChange,
  onPageSizeChange,
  onRefresh,
  onViewDetail,
  onDismissError,
}: ReceptionHistoryTableProps) {
  const from = history.length === 0 ? 0 : (page - 1) * pageSize + 1
  const to = (page - 1) * pageSize + history.length

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#7A1622]" />
          <h2 className="text-sm font-bold text-slate-900">
            Historial de Recepciones
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
            {loading
              ? 'Actualizando...'
              : history.length === 0
                ? '0 registros'
                : `Mostrando ${from}–${to}`}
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

      {error && (
        <HomologatedErrorAlert
          error={{ ...error, actionLabel: 'Reintentar' }}
          onAction={onRefresh}
          onDismiss={onDismissError}
        />
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-4 py-2.5">N° Recepción</th>
              <th className="px-4 py-2.5">Orden de Compra</th>
              <th className="px-4 py-2.5">Proveedor</th>
              <th className="px-4 py-2.5">Ubicación destino</th>
              <th className="px-4 py-2.5 text-right">Unidades</th>
              <th className="px-4 py-2.5">Estado</th>
              <th className="px-4 py-2.5">Fecha</th>
              <th className="px-4 py-2.5 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {loading && history.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  Cargando historial de recepciones...
                </td>
              </tr>
            ) : history.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  No hay recepciones registradas en el servidor.
                </td>
              </tr>
            ) : (
              history.map((item) => {
                const totalUnits = item.stockMoves.reduce(
                  (acc, move) => acc + (Number(move.doneQty) || 0),
                  0,
                )
                return (
                  <tr
                    key={item.publicId}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {item.pickingNumber}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {item.purchase?.orderNumber ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {item.purchase?.supplier.name ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {item.destLocation.code} — {item.destLocation.name}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatQty(String(totalUnits))}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        {PICKING_STATUS_LABELS[item.status] ?? item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDateTime(item.completedAt ?? item.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onViewDetail(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#7A1622] hover:text-[#7A1622]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Ver</span>
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pie de paginación servidor (skip / take) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span>Filas por página:</span>
          <select
            aria-label="Filas por página del historial"
            value={pageSize}
            onChange={(event) =>
              onPageSizeChange(Number(event.target.value) as HistoryPageSize)
            }
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-[#7A1622] focus:outline-none"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-medium text-slate-700">Página {page}</span>
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, page - 1))}
            disabled={page <= 1 || loading}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Anterior</span>
          </button>
          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={!hasMore || loading}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>Siguiente</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  )
}
