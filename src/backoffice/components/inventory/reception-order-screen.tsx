import {
  ArrowLeft,
  Copy,
  PackageCheck,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { type FormEvent } from 'react'
import type {
  BackendPurchaseOrder,
  BackendStockLocation,
} from '../../../common/api/domains/inventory-api'
import {
  formatDateTime,
  formatQty,
  STATUS_BADGE_MAP,
  type EditableReceiptLine,
} from './reception-utils'

export interface ReceptionOrderScreenProps {
  order: BackendPurchaseOrder
  lines: ReadonlyArray<EditableReceiptLine>
  sellableLocations: ReadonlyArray<BackendStockLocation>
  compatibleLocations: {
    AVAILABLE: ReadonlyArray<BackendStockLocation>
    DAMAGED: ReadonlyArray<BackendStockLocation>
  }
  destLocationId: string
  onChangeDestLocation: (locationId: string) => void
  onUpdateLine: (rowKey: string, patch: Partial<EditableReceiptLine>) => void
  onSplitLine: (line: EditableReceiptLine) => void
  onRemoveSplitRow: (rowKey: string) => void
  errorsByRowKey: Map<string, string>
  groupedErrors: ReadonlyArray<string>
  totalUnitsToReceive: number
  canSubmit: boolean
  isSubmitting: boolean
  loadingPreview: boolean
  onRefreshPreview: () => void
  onBack: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

/**
 * Pantalla completa de recepción para una orden de compra seleccionada (no es un modal).
 */
export function ReceptionOrderScreen({
  order,
  lines,
  sellableLocations,
  compatibleLocations,
  destLocationId,
  onChangeDestLocation,
  onUpdateLine,
  onSplitLine,
  onRemoveSplitRow,
  errorsByRowKey,
  groupedErrors,
  totalUnitsToReceive,
  canSubmit,
  isSubmitting,
  loadingPreview,
  onRefreshPreview,
  onBack,
  onSubmit,
}: ReceptionOrderScreenProps) {
  const badge =
    order.status === 'APPROVED' || order.status === 'PARTIALLY_RECEIVED'
      ? STATUS_BADGE_MAP[order.status]
      : null

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      {/* Cabecera con botón Volver */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#7A1622] hover:bg-white hover:text-[#7A1622]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver a órdenes</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-mono text-lg font-bold text-slate-900">
              {order.orderNumber}
            </h2>
            {badge && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
              >
                {badge.label}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600">
            Proveedor:{' '}
            <span className="font-semibold text-slate-800">
              {order.supplier.name}
            </span>{' '}
            · Total OC: <span className="font-mono">${order.totalUsd}</span> ·{' '}
            {formatDateTime(order.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
            {lines.length} línea(s) · {formatQty(String(totalUnitsToReceive))}{' '}
            uds a ingresar
          </span>
          <button
            type="button"
            onClick={onRefreshPreview}
            disabled={loadingPreview}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingPreview ? 'animate-spin' : ''}`}
            />
            <span>Refrescar saldos</span>
          </button>
        </div>
      </div>

      {/* Selector de ubicación destino */}
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block space-y-1.5 text-xs">
          <span className="font-semibold text-slate-700">
            Ubicación destino principal (Vendible) *
          </span>
          <select
            value={destLocationId}
            onChange={(event) => onChangeDestLocation(event.target.value)}
            disabled={sellableLocations.length === 0}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/15 disabled:bg-slate-50"
          >
            {sellableLocations.length === 0 ? (
              <option value="">Sin ubicaciones vendibles activas</option>
            ) : (
              sellableLocations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.code} — {loc.name}
                </option>
              ))
            )}
          </select>
          <p className="text-[11px] text-slate-500">
            Las ubicaciones por línea se filtran automáticamente al mismo
            almacén de esta ubicación destino.
          </p>
        </label>
      </div>

      {/* Tabla ancha de líneas */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-4 py-2.5">Repuesto</th>
              <th className="px-4 py-2.5 text-right">Ordenado</th>
              <th className="px-4 py-2.5 text-right">Recibido</th>
              <th className="px-4 py-2.5 text-right">Pendiente</th>
              <th className="px-4 py-2.5 text-center">A recibir</th>
              <th className="px-4 py-2.5">Condición</th>
              <th className="px-4 py-2.5">Ubicación</th>
              <th className="px-4 py-2.5 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {lines.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  {loadingPreview
                    ? 'Cargando saldo pendiente por línea...'
                    : 'Esta orden no tiene líneas pendientes por recibir.'}
                </td>
              </tr>
            ) : (
              lines.map((line) => {
                const isBaseRow = line.rowKey.endsWith('-base')
                const rowLocations = compatibleLocations[line.condition]
                const rowError = errorsByRowKey.get(line.rowKey) ?? null
                return (
                  <tr
                    key={line.rowKey}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-3">
                      <p className="font-mono text-[11px] font-semibold text-slate-800">
                        {line.sku}
                      </p>
                      <p className="text-slate-600">{line.name}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatQty(line.orderedQty)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-500">
                      {formatQty(line.receivedQty)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatQty(line.pendingQty)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        step="1"
                        value={line.doneQty}
                        aria-label={`Cantidad a recibir para ${line.sku}`}
                        aria-invalid={Boolean(rowError)}
                        onKeyDown={(event) => {
                          if (
                            event.key === '.' ||
                            event.key === ',' ||
                            event.key === '-' ||
                            event.key === '+' ||
                            event.key === 'e' ||
                            event.key === 'E'
                          ) {
                            event.preventDefault()
                          }
                        }}
                        onChange={(event) => {
                          const nextVal = event.target.value
                          if (nextVal !== '' && !/^\d+$/.test(nextVal)) {
                            return
                          }
                          onUpdateLine(line.rowKey, { doneQty: nextVal })
                        }}
                        className={`w-24 rounded-lg border bg-white px-2.5 py-1.5 text-center text-xs font-semibold tabular-nums text-slate-900 [appearance:textfield] focus:outline-none focus:ring-2 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${
                          rowError
                            ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-500/15'
                            : 'border-slate-300 focus:border-[#7A1622] focus:ring-[#7A1622]/15'
                        }`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={line.condition}
                        aria-label={`Condición para ${line.sku}`}
                        onChange={(event) =>
                          onUpdateLine(line.rowKey, {
                            condition: event.target.value as
                              | 'AVAILABLE'
                              | 'DAMAGED',
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#7A1622] focus:outline-none"
                      >
                        <option value="AVAILABLE">
                          Buen estado (Vendible)
                        </option>
                        <option value="DAMAGED">Dañado</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={line.locationId}
                        aria-label={`Ubicación para ${line.sku}`}
                        onChange={(event) =>
                          onUpdateLine(line.rowKey, {
                            locationId: event.target.value,
                          })
                        }
                        className="w-full max-w-[260px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#7A1622] focus:outline-none"
                      >
                        {line.condition === 'AVAILABLE' && (
                          <option value="">Usar destino principal</option>
                        )}
                        {rowLocations.length === 0 ? (
                          <option value="">
                            {line.condition === 'DAMAGED'
                              ? 'Sin ubicación de dañados'
                              : 'Sin ubicaciones vendibles'}
                          </option>
                        ) : (
                          rowLocations.map((loc) => (
                            <option key={loc.id} value={loc.id}>
                              {loc.code} — {loc.name}
                            </option>
                          ))
                        )}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isBaseRow ? (
                        <button
                          type="button"
                          onClick={() => onSplitLine(line)}
                          title="Dividir línea para registrar parte en otra condición"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:border-[#0D9488] hover:text-[#0D9488]"
                        >
                          <Copy className="h-3 w-3" />
                          <span>Dividir</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onRemoveSplitRow(line.rowKey)}
                          title="Quitar sublínea"
                          className="inline-flex items-center rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      {/* Pie de confirmación */}
      <div className="space-y-3 border-t border-slate-100 pt-4">
        {groupedErrors.length > 0 && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700"
          >
            {groupedErrors.join(' · ')}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7A1622] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <PackageCheck className="h-4 w-4" />
            <span>
              {isSubmitting
                ? 'Registrando recepción...'
                : 'Confirmar recepción'}
            </span>
          </button>
        </div>
      </div>
    </form>
  )
}
