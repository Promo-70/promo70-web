import { Eye, Layers, Pencil } from 'lucide-react'
import type { Dispatch, SetStateAction } from 'react'
import type { BackendProduct } from '../../../common/api/domains/catalog-api'
import type { CurrencyDisplayMode } from '../../../common/types/operational'
import {
  convertUsdToVes,
  formatUsd,
  formatVes,
} from '../../../common/utils/currency'
import type { CatalogProduct } from '../../types/operations'
import { inferProductCategory } from '../../utils/vehicle-filters'
import {
  PAGE_SIZE_OPTIONS,
  type CatalogPageSize,
} from './catalog-constants'

export interface CatalogTableProps {
  isLoading?: boolean
  paginatedProducts: ReadonlyArray<CatalogProduct>
  rawProductsMap: Record<string, BackendProduct>
  bcvRateValue: string
  currencyMode: CurrencyDisplayMode
  canManageCatalog: boolean
  filtersOpen: boolean
  stickyTheadTop: number
  showingFrom: number
  showingTo: number
  totalCatalogCount: number
  pageSize: CatalogPageSize
  setPageSize: (size: CatalogPageSize) => void
  safeCurrentPage: number
  totalPages: number
  setCurrentPage: Dispatch<SetStateAction<number>>
  onViewDetail: (product: CatalogProduct) => void
  onEditProduct: (product: CatalogProduct) => void
}

/**
 * Tabla principal de catálogo de repuestos (8 columnas) con encabezado y paginación sticky.
 */
export function CatalogTable({
  isLoading = false,
  paginatedProducts,
  rawProductsMap,
  bcvRateValue,
  currencyMode,
  canManageCatalog,
  filtersOpen,
  stickyTheadTop,
  showingFrom,
  showingTo,
  totalCatalogCount,
  pageSize,
  setPageSize,
  safeCurrentPage,
  totalPages,
  setCurrentPage,
  onViewDetail,
  onEditProduct,
}: CatalogTableProps) {
  return (
    <div className="relative z-0 rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto xl:overflow-x-visible">
        <table className="w-full border-collapse text-left text-xs">
          <thead
            style={{
              top: !filtersOpen ? `${stickyTheadTop}px` : undefined,
            }}
            className={`bg-slate-50 ${
              filtersOpen
                ? 'shadow-[0_1px_0_0_rgb(226,232,240)]'
                : 'sticky z-20 shadow-[0_-14px_0_0_#f8fafc,0_1px_0_0_rgb(226,232,240)]'
            }`}
          >
            <tr className="border-b border-slate-200 text-[10px] font-semibold uppercase tracking-wider text-slate-500 xl:text-[11px]">
              <th className="px-2.5 py-2.5 xl:px-4 xl:py-3">Código / Original</th>
              <th className="px-2.5 py-2.5 xl:px-4 xl:py-3">Repuesto</th>
              <th className="hidden px-2.5 py-2.5 md:table-cell xl:px-4 xl:py-3">Categoría</th>
              <th className="hidden px-2.5 py-2.5 lg:table-cell xl:px-4 xl:py-3">
                Posición / Espec.
              </th>
              <th className="hidden px-2.5 py-2.5 text-right md:table-cell xl:px-4 xl:py-3">
                Existencias
              </th>
              <th className="hidden px-2.5 py-2.5 text-right md:table-cell xl:px-4 xl:py-3">
                Costo / Margen
              </th>
              <th className="px-2.5 py-2.5 text-right xl:px-4 xl:py-3">Precio Venta</th>
              <th className="px-2.5 py-2.5 text-right xl:px-4 xl:py-3">Estado / Acción</th>
            </tr>
          </thead>
          <tbody className="relative z-0 divide-y divide-slate-200">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, index) => (
                <tr key={`skeleton-${index}`} className="animate-pulse">
                  <td className="px-2.5 py-3 xl:px-4">
                    <div className="h-3.5 w-24 rounded bg-slate-200" />
                    <div className="mt-1.5 h-3 w-16 rounded bg-slate-100" />
                  </td>
                  <td className="px-2.5 py-3 xl:px-4">
                    <div className="h-3.5 w-40 rounded bg-slate-200" />
                    <div className="mt-1.5 h-3 w-28 rounded bg-slate-100" />
                  </td>
                  <td className="hidden px-2.5 py-3 md:table-cell xl:px-4">
                    <div className="h-3.5 w-20 rounded bg-slate-200" />
                  </td>
                  <td className="hidden px-2.5 py-3 lg:table-cell xl:px-4">
                    <div className="h-3.5 w-16 rounded bg-slate-200" />
                  </td>
                  <td className="hidden px-2.5 py-3 text-right md:table-cell xl:px-4">
                    <div className="ml-auto h-3.5 w-12 rounded bg-slate-200" />
                  </td>
                  <td className="hidden px-2.5 py-3 text-right md:table-cell xl:px-4">
                    <div className="ml-auto h-3.5 w-16 rounded bg-slate-200" />
                  </td>
                  <td className="px-2.5 py-3 text-right xl:px-4">
                    <div className="ml-auto h-3.5 w-14 rounded bg-slate-200" />
                  </td>
                  <td className="px-2.5 py-3 text-right xl:px-4">
                    <div className="ml-auto h-6 w-16 rounded-lg bg-slate-200" />
                  </td>
                </tr>
              ))
            ) : (
              paginatedProducts.map((product) => {
              const raw = rawProductsMap[product.id]
              const qtyAvailable = raw
                ? Number(raw.qtyAvailable)
                : product.stockAvailable
              const unitCode = raw?.unitMeasure?.code ?? 'UND'
              const priceVes = convertUsdToVes(product.priceUsd, bcvRateValue)
              const positionSpec =
                product.determinantVariableValue?.trim() || '—'
              const compats = raw?.productCompatibilities ?? []
              let cleanApplication = 'Sin compatibilidad asignada'
              if (product.compatibilityScope === 'universal') {
                cleanApplication = 'Aplicación Universal'
              } else if (compats.length > 0) {
                const first = compats[0]
                const primaryLabel = first.car
                  ? `${first.car.carModel.carBrand.name} ${first.car.carModel.name} (${first.car.yearFrom}${first.car.yearTo ? `–${first.car.yearTo}` : '+'})`
                  : first.engine
                    ? `Motor ${first.engine.code}`
                    : 'Compatibilidad registrada'
                cleanApplication =
                  compats.length > 1
                    ? `${primaryLabel} +${compats.length - 1} más`
                    : primaryLabel
              } else if (
                product.isKit &&
                product.compatibleVehicles &&
                product.compatibleVehicles !== 'Por definir'
              ) {
                cleanApplication = product.compatibleVehicles
              }
              const rowSummary = `${product.brand} · ${cleanApplication}`

              return (
                <tr
                  key={product.id}
                  className="odd:bg-white even:bg-slate-50/70 transition-colors hover:bg-slate-100/80"
                >
                  <td className="max-w-[140px] px-2.5 py-2.5 align-top xl:max-w-[180px] xl:px-4 xl:py-3">
                    <p className="break-words font-mono text-[11px] font-bold text-slate-900 xl:text-xs">
                      {product.sku}
                    </p>
                    <p className="break-words text-[10px] text-slate-500 xl:text-[11px]">
                      OEM: {product.oemCode}
                    </p>
                  </td>
                  <td className="min-w-[170px] max-w-[230px] px-2.5 py-2.5 align-top xl:max-w-md xl:px-4 xl:py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-semibold text-slate-900">
                        {product.name}
                      </p>
                      {product.isKit && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#0D9488]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#0D9488]">
                          <Layers className="h-3 w-3" />
                          Kit ({product.kitComponents.length})
                        </span>
                      )}
                      {product.compatibilityScope === 'universal' && (
                        <span className="inline-flex items-center rounded bg-[#0D9488]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#0D9488]">
                          Universal Verificado
                        </span>
                      )}
                      {product.compatibilityScope === 'pending' && (
                        <span className="inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                          Pendiente de verificación
                        </span>
                      )}
                    </div>
                    <p
                      title={rowSummary}
                      className="mt-0.5 truncate text-[11px] text-slate-500"
                    >
                      {rowSummary}
                    </p>
                  </td>
                  <td className="hidden px-2.5 py-2.5 align-top md:table-cell xl:px-4 xl:py-3">
                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                      {inferProductCategory(product)}
                    </span>
                  </td>
                  <td className="hidden px-2.5 py-2.5 align-top lg:table-cell xl:px-4 xl:py-3">
                    {positionSpec !== '—' ? (
                      <span
                        title={
                          product.determinantVariableName
                            ? `${product.determinantVariableName}: ${positionSpec}`
                            : positionSpec
                        }
                        className="inline-block rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {positionSpec}
                      </span>
                    ) : null}
                  </td>
                  <td className="hidden whitespace-nowrap px-2.5 py-2.5 text-right align-top tabular-nums md:table-cell xl:px-4 xl:py-3">
                    {qtyAvailable <= 0 ? (
                      <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                        0 {unitCode}
                      </span>
                    ) : (
                      <span className="font-semibold text-slate-800">
                        {qtyAvailable} {unitCode}
                      </span>
                    )}
                  </td>
                  <td className="hidden whitespace-nowrap px-2.5 py-2.5 text-right align-top tabular-nums md:table-cell xl:px-4 xl:py-3">
                    <p className="font-medium text-slate-800">
                      {formatUsd(product.costUsd)}
                    </p>
                    {Number(product.priceUsd) <= 0 ? (
                      <p className="text-[11px] font-medium text-amber-700">
                        Sin precio
                      </p>
                    ) : product.marginPercent < 0 ? (
                      <p className="text-[11px] font-medium text-rose-600">
                        {product.marginPercent}%
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        {product.marginPercent > 0
                          ? `+${product.marginPercent}%`
                          : '0%'}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2.5 text-right align-top tabular-nums xl:px-4 xl:py-3">
                    {(currencyMode === 'USD' || currencyMode === 'DUAL') && (
                      <p className="font-bold text-slate-900">
                        {formatUsd(product.priceUsd)}
                      </p>
                    )}
                    {(currencyMode === 'VES' || currencyMode === 'DUAL') && (
                      <p className="text-[11px] font-semibold text-[#0D9488]">
                        {formatVes(priceVes)}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2.5 text-right align-top xl:px-4 xl:py-3">
                    <div className="inline-flex flex-col items-end gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          product.isActive
                            ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-500'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            product.isActive
                              ? 'bg-emerald-500'
                              : 'bg-slate-400'
                          }`}
                        />
                        {product.isActive ? 'Activo' : 'Inactivo'}
                      </span>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onViewDetail(product)}
                          title="Ver detalle"
                          aria-label="Ver detalle"
                          className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:border-teal-400 hover:bg-teal-100/80 hover:text-teal-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={!canManageCatalog}
                          title={
                            canManageCatalog
                              ? 'Editar repuesto'
                              : 'Sin permisos para editar'
                          }
                          aria-label="Editar repuesto"
                          onClick={() => onEditProduct(product)}
                          className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:border-[#7A1622]/30 hover:bg-[#7A1622]/10 hover:text-[#7A1622] disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-300 disabled:hover:bg-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              )
            })
            )}

            {!isLoading && paginatedProducts.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  No se encontraron productos que coincidan con los filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Barra de paginación consistente con Punto de Venta */}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-slate-200 bg-white/95 px-4 py-3 pr-32 text-xs text-slate-600 backdrop-blur-sm">
        <span>
          Mostrando{' '}
          <strong className="text-slate-900">
            {showingFrom}–{showingTo}
          </strong>{' '}
          de <strong className="text-slate-900">{totalCatalogCount}</strong>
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
    </div>
  )
}
