import { Layers, Minus, Plus, Trash2, X } from 'lucide-react'
import type { Dispatch, FormEvent, SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import { formatUsd } from '../../../common/utils/currency'
import type { ProductGama } from '../../types/operations'
import { SearchableFilterCombobox } from '../searchable-filter-combobox'
import {
  computeMarginFromPrice,
  computePriceFromMargin,
  type KitComponentDraft,
  type KitFormState,
} from './catalog-constants'

export interface CatalogKitModalProps {
  isOpen: boolean
  editingId: string | null
  kitForm: KitFormState
  setKitForm: Dispatch<SetStateAction<KitFormState>>
  kitItems: ReadonlyArray<KitComponentDraft>
  kitError: string | null
  individualPartOptions: ReadonlyArray<string>
  accumulatedKitCostUsd: string
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onAddComponent: (selectedOption: string) => void
  onUpdateComponentQty: (sku: string, delta: number) => void
  onRemoveComponent: (sku: string) => void
}

/**
 * Modal dedicado para la creación y edición de Kits / Combos de repuestos.
 */
export function CatalogKitModal({
  isOpen,
  editingId,
  kitForm,
  setKitForm,
  kitItems,
  kitError,
  individualPartOptions,
  accumulatedKitCostUsd,
  onClose,
  onSubmit,
  onAddComponent,
  onUpdateComponentQty,
  onRemoveComponent,
}: CatalogKitModalProps) {
  if (!isOpen) {
    return null
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kit-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#7A1622]" />
            <h2
              id="kit-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              {editingId
                ? `Editar Kit / Combo (${kitForm.sku})`
                : 'Crear Kit / Combo de Repuestos'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de kit"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          {kitError && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
              {kitError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                Código SKU del Kit *
              </span>
              <input
                type="text"
                required
                value={kitForm.sku}
                onChange={(e) =>
                  setKitForm((prev) => ({ ...prev, sku: e.target.value }))
                }
                placeholder="Ej. KIT-AFN-20K"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                Nombre del Kit *
              </span>
              <input
                type="text"
                required
                value={kitForm.name}
                onChange={(e) =>
                  setKitForm((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Ej. Kit Afinación Mayor 20.000 km"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">Marca</span>
              <input
                type="text"
                value={kitForm.brand}
                onChange={(e) =>
                  setKitForm((prev) => ({ ...prev, brand: e.target.value }))
                }
                placeholder="Ej. ACDelco / Multimarca"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">Gama</span>
              <select
                value={kitForm.gama}
                onChange={(e) =>
                  setKitForm((prev) => ({
                    ...prev,
                    gama: e.target.value as ProductGama,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
              >
                <option value="OEM">OEM</option>
                <option value="Aftermarket">Aftermarket</option>
                <option value="Genérico">Genérico</option>
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                Vehículos compatibles
              </span>
              <input
                type="text"
                value={kitForm.compatibleVehicles}
                onChange={(e) =>
                  setKitForm((prev) => ({
                    ...prev,
                    compatibleVehicles: e.target.value,
                  }))
                }
                placeholder="Ej. Toyota Corolla 1.8L"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
              />
            </label>
          </div>

          {/* Selector buscable de componentes del catálogo */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-800">
                Agregar repuestos del catálogo al Kit *
              </p>
              <SearchableFilterCombobox
                options={individualPartOptions}
                value="ALL"
                allLabel="Buscar y seleccionar repuesto del catálogo..."
                placeholder="Buscar por código o nombre..."
                ariaLabel="Agregar componente al kit"
                onChange={onAddComponent}
              />
            </div>

            {kitItems.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-4 text-center text-xs text-slate-500">
                Aún no has agregado componentes. Usa el buscador superior para
                armar el combo.
              </p>
            ) : (
              <ul className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {kitItems.map((item) => (
                  <li
                    key={item.sku}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono font-bold text-[#7A1622]">
                        {item.sku}
                      </p>
                      <p className="truncate text-slate-700">
                        {item.name} ·{' '}
                        <span className="font-semibold text-slate-900">
                          {formatUsd(item.unitCostUsd)} c/u
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                        <button
                          type="button"
                          onClick={() => onUpdateComponentQty(item.sku, -1)}
                          aria-label={`Disminuir cantidad de ${item.sku}`}
                          className="px-2 py-1 text-slate-600 hover:text-slate-900"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[24px] text-center font-mono font-bold text-slate-900">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateComponentQty(item.sku, 1)}
                          aria-label={`Aumentar cantidad de ${item.sku}`}
                          className="px-2 py-1 text-slate-600 hover:text-slate-900"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveComponent(item.sku)}
                        aria-label={`Quitar ${item.sku}`}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Costo Acumulado + Margen + Precio Venta Bidireccional */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span className="block font-semibold text-slate-600">
                Costo Acumulado
              </span>
              <span className="block font-mono text-base font-bold text-slate-900">
                {formatUsd(accumulatedKitCostUsd)}
              </span>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">Margen (%)</span>
              <input
                type="number"
                step="0.01"
                value={kitForm.marginPercent}
                onChange={(e) => {
                  const nextMargin = Number(e.target.value) || 0
                  setKitForm((prev) => ({
                    ...prev,
                    marginPercent: nextMargin,
                    priceUsd: computePriceFromMargin(
                      accumulatedKitCostUsd,
                      nextMargin,
                    ),
                  }))
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                Precio Venta USD
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={kitForm.priceUsd}
                onChange={(e) => {
                  const nextPrice = e.target.value
                  setKitForm((prev) => ({
                    ...prev,
                    priceUsd: nextPrice,
                    marginPercent: computeMarginFromPrice(
                      accumulatedKitCostUsd,
                      nextPrice,
                    ),
                  }))
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-[#7A1622] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={kitForm.isActive}
                onChange={(e) =>
                  setKitForm((prev) => ({
                    ...prev,
                    isActive: e.target.checked,
                  }))
                }
                className="rounded border-slate-300 text-[#7A1622]"
              />
              <span>Kit activo en catálogo</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B]"
              >
                {editingId ? 'Guardar Cambios' : 'Crear Kit / Combo'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
