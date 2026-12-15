import { Check, Copy, Pencil, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import type { BackendProduct } from '../../../common/api/domains/catalog-api'
import {
  convertUsdToVes,
  formatUsd,
  formatVes,
} from '../../../common/utils/currency'
import type { CatalogProduct } from '../../types/operations'
import { inferProductCategory } from '../../utils/vehicle-filters'
import { formatAuditDate } from './catalog-constants'

export interface CatalogDetailModalProps {
  detailProduct: CatalogProduct | null
  raw?: BackendProduct
  bcvRateValue: string
  canManageCatalog: boolean
  copiedField: 'sku' | 'oem' | null
  onCopyCode: (field: 'sku' | 'oem', value: string) => void
  onClose: () => void
  onEditProduct: (product: CatalogProduct) => void
}

/**
 * Modal de solo lectura (Ver) con ficha técnica completa, KPIs y trazabilidad.
 */
export function CatalogDetailModal({
  detailProduct,
  raw,
  bcvRateValue,
  canManageCatalog,
  copiedField,
  onCopyCode,
  onClose,
  onEditProduct,
}: CatalogDetailModalProps) {
  if (!detailProduct) {
    return null
  }

  const qtyAvailable = raw
    ? Number(raw.qtyAvailable)
    : detailProduct.stockAvailable
  const unitLabel = raw?.unitMeasure
    ? `${raw.unitMeasure.code} (${raw.unitMeasure.name})`
    : 'UND'
  const priceVes = convertUsdToVes(detailProduct.priceUsd, bcvRateValue)
  const altCodes = [...(raw?.productAlternateCodes ?? [])].sort(
    (a, b) => Number(b.id) - Number(a.id),
  )
  const rawCompatibilities = raw?.productCompatibilities ?? []
  const compatibilities = Array.from(
    new Map(
      rawCompatibilities.map((comp) => {
        const key = comp.car
          ? `${comp.car.carModel.carBrand.name}|${comp.car.carModel.name}|${comp.car.yearFrom}-${comp.car.yearTo ?? ''}|${comp.car.engine.code}|${comp.determinantVariableValue ?? ''}`
          : `${comp.engine?.code ?? comp.id}|${comp.determinantVariableValue ?? ''}`
        return [key, comp]
      }),
    ).values(),
  )
  const eqAsSource = raw?.productEquivalencesAsProduct ?? []
  const eqAsTarget = raw?.productEquivalencesAsEquivalentProduct ?? []

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onCopyCode('sku', detailProduct.sku)}
                title="Copiar código interno"
                className="inline-flex items-center gap-1 rounded bg-[#7A1622]/5 px-2 py-0.5 font-mono text-xs font-bold text-[#7A1622] transition-colors hover:bg-[#7A1622]/10"
              >
                <span>{detailProduct.sku}</span>
                {copiedField === 'sku' ? (
                  <span className="inline-flex items-center gap-0.5 font-sans text-[10px] font-semibold text-emerald-700">
                    <Check className="h-3 w-3" />
                    Copiado
                  </span>
                ) : (
                  <Copy className="h-3 w-3 opacity-70" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onCopyCode('oem', detailProduct.oemCode)}
                title="Copiar código OEM"
                className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-200"
              >
                <span>OEM: {detailProduct.oemCode}</span>
                {copiedField === 'oem' ? (
                  <span className="inline-flex items-center gap-0.5 font-sans text-[10px] font-semibold text-emerald-700">
                    <Check className="h-3 w-3" />
                    Copiado
                  </span>
                ) : (
                  <Copy className="h-3 w-3 opacity-70" />
                )}
              </button>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  detailProduct.isActive
                    ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-100 text-slate-500'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    detailProduct.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
                {detailProduct.isActive ? 'Activo' : 'Inactivo'}
              </span>
            </div>
            <h2
              id="detail-modal-title"
              className="mt-1.5 text-lg font-bold text-slate-900"
            >
              {detailProduct.name}
            </h2>
            <p className="text-xs text-slate-500">
              {detailProduct.brand} · {inferProductCategory(detailProduct)} ·
              Unidad: {unitLabel}
              {detailProduct.determinantVariableValue
                ? ` · ${detailProduct.determinantVariableName ?? 'Posición'}: ${detailProduct.determinantVariableValue}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha técnica"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Resumen financiero y existencias */}
        <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] font-medium text-slate-500">Costo USD</p>
            <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
              {formatUsd(detailProduct.costUsd)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[11px] font-medium text-slate-500">Margen</p>
            <p
              className={`mt-1 text-sm font-bold tabular-nums ${
                Number(detailProduct.priceUsd) <= 0
                  ? 'text-amber-700'
                  : detailProduct.marginPercent < 0
                    ? 'text-rose-600'
                    : 'text-slate-900'
              }`}
            >
              {Number(detailProduct.priceUsd) <= 0
                ? 'Sin precio'
                : detailProduct.marginPercent > 0
                  ? `+${detailProduct.marginPercent}%`
                  : `${detailProduct.marginPercent}%`}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
            <p className="text-[11px] font-medium text-slate-500">
              Precio Venta
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
              {formatUsd(detailProduct.priceUsd)}
            </p>
            <p className="text-[11px] font-semibold text-[#0D9488] tabular-nums">
              {formatVes(priceVes)}
            </p>
          </div>
          <div
            className={`rounded-xl border p-3 ${
              qtyAvailable <= 0
                ? 'border-amber-200 bg-amber-50/70'
                : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500">
              Existencias
            </p>
            <p
              className={`mt-1 text-sm font-bold tabular-nums ${
                qtyAvailable <= 0 ? 'text-amber-800' : 'text-slate-900'
              }`}
            >
              {qtyAvailable <= 0
                ? `Sin stock (0 ${raw?.unitMeasure?.code ?? 'UND'})`
                : `${qtyAvailable} ${raw?.unitMeasure?.code ?? 'UND'}`}
            </p>
          </div>
        </div>

        {/* Códigos alternos */}
        <div
          className={`rounded-xl border border-slate-200 bg-white text-xs ${
            altCodes.length === 0 ? 'px-3.5 py-2.5' : 'space-y-2 p-3.5'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-slate-900">
              Códigos alternos ({altCodes.length})
            </h3>
            {altCodes.length === 0 && (
              <span className="text-[11px] text-slate-400">
                Sin códigos alternos registrados
              </span>
            )}
          </div>
          {altCodes.length > 0 && (
            <ul className="space-y-1">
              {altCodes.map((alt, index) => (
                <li
                  key={alt.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                >
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <strong className="font-mono">{alt.alternateCode}</strong>
                    {index === 0 && (
                      <span className="rounded bg-[#0D9488]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#0D9488]">
                        Más reciente
                      </span>
                    )}
                    {alt.brandReference ? ` · ${alt.brandReference}` : ''}
                  </span>
                  <span className="text-[11px] font-medium text-[#0D9488]">
                    {alt.technicalSource?.title ??
                      `Fuente #${alt.technicalSourceId}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Compatibilidades por vehículo / motor */}
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900">
              Compatibilidades ({compatibilities.length})
            </h3>
            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
              {detailProduct.compatibilityScope === 'universal'
                ? 'Universal Verificado'
                : detailProduct.compatibilityScope === 'pending'
                  ? 'Pendiente de verificación'
                  : 'Específica por vehículo'}
            </span>
          </div>

          {compatibilities.length === 0 ? (
            <p className="text-slate-500">
              {detailProduct.compatibilityScope === 'universal'
                ? 'Aplicación universal verificada (no requiere filas por vehículo).'
                : 'Sin compatibilidades registradas por vehículo/motor.'}
            </p>
          ) : (
            <ul className="space-y-1">
              {compatibilities.map((comp) => {
                const targetLabel = comp.car
                  ? `${comp.car.carModel.carBrand.name} ${comp.car.carModel.name} (${comp.car.yearFrom}${comp.car.yearTo ? `–${comp.car.yearTo}` : '+'}) · ${comp.car.engine.code} ${comp.car.engine.displacementL}L`
                  : comp.engine
                    ? `Motor ${comp.engine.code} (${comp.engine.displacementL}L)`
                    : 'Vehículo / Motor registrado'
                const verifier =
                  comp.verifiedByUser?.fullName ||
                  comp.verifiedByUser?.email ||
                  `Usuario #${comp.verifiedBy}`
                const detVarName =
                  raw?.category.determinantVariableName ??
                  detailProduct.determinantVariableName ??
                  'Especificación'
                const sourceTitle =
                  comp.technicalSource?.title ?? `#${comp.technicalSourceId}`
                return (
                  <li
                    key={comp.id}
                    title={`${targetLabel}${comp.determinantVariableValue ? ` · ${detVarName}: ${comp.determinantVariableValue}` : ''} · Fuente: ${sourceTitle} · Verificado por ${verifier} (${formatAuditDate(comp.createdAt)})`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px]"
                  >
                    <span className="truncate font-semibold text-slate-900">
                      {targetLabel}
                      {comp.determinantVariableValue && (
                        <span className="ml-1.5 font-medium text-slate-600">
                          · {detVarName}: {comp.determinantVariableValue}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 font-medium text-[#0D9488]">
                      {sourceTitle}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* Equivalencias cruzadas */}
        <div
          className={`rounded-xl border border-slate-200 bg-white text-xs ${
            eqAsSource.length + eqAsTarget.length === 0
              ? 'px-3.5 py-2.5'
              : 'space-y-2 p-3.5'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-slate-900">
              Equivalencias cruzadas ({eqAsSource.length + eqAsTarget.length})
            </h3>
            {eqAsSource.length + eqAsTarget.length === 0 && (
              <span className="text-[11px] text-slate-400">
                Sin equivalencias cruzadas registradas
              </span>
            )}
          </div>
          {eqAsSource.length + eqAsTarget.length > 0 && (
            <ul className="space-y-1">
              {eqAsSource.map((eq) => (
                <li
                  key={eq.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                >
                  <span>
                    <strong className="font-mono">
                      {eq.equivalentProduct?.internalSku ??
                        eq.equivalentProductId}
                    </strong>{' '}
                    · {eq.equivalentProduct?.name ?? 'Equivalente'} (
                    {eq.isBidirectional ? 'Bidireccional' : 'Unidireccional'})
                  </span>
                  <span className="text-[11px] font-medium text-[#0D9488]">
                    {eq.technicalSource?.title ??
                      `Fuente #${eq.technicalSourceId}`}
                  </span>
                </li>
              ))}
              {eqAsTarget.map((eq) => (
                <li
                  key={eq.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                >
                  <span>
                    <strong className="font-mono">
                      {eq.product?.internalSku ?? eq.productId}
                    </strong>{' '}
                    · {eq.product?.name ?? 'Equivalente'} (
                    {eq.isBidirectional
                      ? 'Bidireccional'
                      : 'Referencia inversa'}
                    )
                  </span>
                  <span className="text-[11px] font-medium text-[#0D9488]">
                    {eq.technicalSource?.title ??
                      `Fuente #${eq.technicalSourceId}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-3">
          {compatibilities.length > 0 && (
            <p className="text-[11px] text-slate-400">
              Última verificación:{' '}
              {compatibilities[0].verifiedByUser?.fullName ??
                compatibilities[0].verifiedByUser?.email ??
                `Usuario #${compatibilities[0].verifiedBy}`}{' '}
              · {formatAuditDate(compatibilities[0].createdAt)}
              {raw?.publicId ? ` · ID: ${raw.publicId.slice(0, 8)}` : ''}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            {!canManageCatalog ? (
              <p className="text-[11px] font-medium text-slate-500">
                Modo solo lectura: tu rol no tiene permisos para modificar el
                catálogo
              </p>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cerrar
              </button>
              {canManageCatalog && (
                <button
                  type="button"
                  onClick={() => onEditProduct(detailProduct)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Editar ficha</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
