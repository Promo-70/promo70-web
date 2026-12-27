import { Trash2 } from 'lucide-react'
import type { Dispatch, SetStateAction } from 'react'
import type {
  BackendCar,
  BackendEngine,
  BackendProduct,
  BackendProductCategory,
  BackendTechnicalSource,
} from '../../../common/api/domains/catalog-api'
import { formatAuditDate, type ProductFormState } from './catalog-constants'

export interface CompatAuditSummary {
  user: string
  date: string
  previousValue: string
  nextValue: string
}

export interface CatalogCompatibilitySectionProps {
  editingId: string | null
  rawProduct?: BackendProduct
  form: ProductFormState
  setForm: Dispatch<SetStateAction<ProductFormState>>
  selectedBackendCategory: BackendProductCategory | null
  backendTechnicalSources: ReadonlyArray<BackendTechnicalSource>
  backendCars: ReadonlyArray<BackendCar>
  backendEngines: ReadonlyArray<BackendEngine>
  compatBrands: ReadonlyArray<{ id: string; name: string }>
  compatModels: ReadonlyArray<{ id: string; name: string }>
  compatCarsForSelection: ReadonlyArray<BackendCar>
  fieldErrors: Record<string, string>
  clearFieldError: (key: string) => void
  getFieldBorderClass: (key: string, focusColor?: string) => string
  draftAltCode: string
  setDraftAltCode: (value: string) => void
  draftAltSourceId: string
  setDraftAltSourceId: (value: string) => void
  onAddAlternateCode: () => void
  onRemoveDraftAlternateCode: (index: number) => void
  editingCompatId: string | null
  setEditingCompatId: (id: string | null) => void
  editCompatSourceId: string
  setEditCompatSourceId: (value: string) => void
  editCompatDeterminantValue: string
  setEditCompatDeterminantValue: (value: string) => void
  editCompatNotes: string
  setEditCompatNotes: (value: string) => void
  isUpdatingCompat: boolean
  compatAuditSummary: CompatAuditSummary | null
  onStartEditCompatibility: (comp: {
    id: string
    technicalSourceId: string
    determinantVariableValue: string | null
    notes: string | null
  }) => void
  onSaveCompatibilityEdit: (comp: {
    id: string
    technicalSourceId: string
    determinantVariableValue: string | null
    technicalSource?: { id: string; title: string; sourceType: string } | null
  }) => Promise<void>
  compatBrandId: string
  setCompatBrandId: (value: string) => void
  compatModelId: string
  setCompatModelId: (value: string) => void
  compatCarId: string
  setCompatCarId: (value: string) => void
  compatEngineId: string
  setCompatEngineId: (value: string) => void
  compatSourceId: string
  setCompatSourceId: (value: string) => void
  compatDeterminantValue: string
  setCompatDeterminantValue: (value: string) => void
  compatNotes: string
  setCompatNotes: (value: string) => void
  onAddCompatibility: () => void
  onRemoveDraftCompatibility: (index: number) => void
}

const POSITION_SUGGESTIONS: ReadonlyArray<string> = [
  'Delantero',
  'Trasero',
  'Izquierdo',
  'Derecho',
  'Delantero izquierdo',
  'Delantero derecho',
  'Trasero izquierdo',
  'Trasero derecho',
]

function isPositionDeterminant(name?: string | null): boolean {
  if (!name) {
    return false
  }
  return /posici[oó]n/i.test(name)
}

/**
 * Sección 2 del modal de producto: Códigos alternos y Compatibilidad vehicular.
 */
export function CatalogCompatibilitySection({
  editingId,
  rawProduct,
  form,
  setForm,
  selectedBackendCategory,
  backendTechnicalSources,
  backendCars,
  backendEngines,
  compatBrands,
  compatModels,
  compatCarsForSelection,
  fieldErrors,
  clearFieldError,
  getFieldBorderClass,
  draftAltCode,
  setDraftAltCode,
  draftAltSourceId,
  setDraftAltSourceId,
  onAddAlternateCode,
  onRemoveDraftAlternateCode,
  editingCompatId,
  setEditingCompatId,
  editCompatSourceId,
  setEditCompatSourceId,
  editCompatDeterminantValue,
  setEditCompatDeterminantValue,
  editCompatNotes,
  setEditCompatNotes,
  isUpdatingCompat,
  compatAuditSummary,
  onStartEditCompatibility,
  onSaveCompatibilityEdit,
  compatBrandId,
  setCompatBrandId,
  compatModelId,
  setCompatModelId,
  compatCarId,
  setCompatCarId,
  compatEngineId,
  setCompatEngineId,
  compatSourceId,
  setCompatSourceId,
  compatDeterminantValue,
  setCompatDeterminantValue,
  compatNotes,
  setCompatNotes,
  onAddCompatibility,
  onRemoveDraftCompatibility,
}: CatalogCompatibilitySectionProps) {
  return (
    <section className="space-y-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
        2. Códigos Alternos y Compatibilidad Vehicular
      </h3>

      {/* Códigos alternos */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
        <p className="text-xs font-semibold text-slate-800">Códigos alternos</p>

        {editingId && (rawProduct?.productAlternateCodes?.length ?? 0) > 0 && (
          <ul className="space-y-1">
            {[...(rawProduct?.productAlternateCodes ?? [])]
              .sort((a, b) => Number(b.id) - Number(a.id))
              .map((alt, index) => (
                <li
                  key={alt.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <strong className="font-mono">{alt.alternateCode}</strong>
                    {index === 0 && form.newAlternateCodes.length === 0 && (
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

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <div className="space-y-1">
            <input
              type="text"
              value={draftAltCode}
              onFocus={() => clearFieldError('altCode')}
              onChange={(e) => {
                clearFieldError('altCode')
                setDraftAltCode(e.target.value)
              }}
              placeholder="Código alterno *"
              className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none ${getFieldBorderClass('altCode')}`}
            />
            {fieldErrors.altCode && (
              <p className="text-[11px] font-medium text-red-600">
                {fieldErrors.altCode}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <select
              value={draftAltSourceId}
              onFocus={() => clearFieldError('altSourceId')}
              onChange={(e) => {
                clearFieldError('altSourceId')
                setDraftAltSourceId(e.target.value)
              }}
              className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none ${getFieldBorderClass('altSourceId')}`}
            >
              <option value="">Seleccionar fuente técnica *</option>
              {backendTechnicalSources.map((src) => (
                <option key={src.id} value={src.id}>
                  {src.title}
                </option>
              ))}
            </select>
            {fieldErrors.altSourceId && (
              <p className="text-[11px] font-medium text-red-600">
                {fieldErrors.altSourceId}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onAddAlternateCode}
            className="h-fit self-start rounded-lg border border-[#0D9488] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-[#0D9488]/10"
          >
            + Añadir código
          </button>
        </div>

        {form.newAlternateCodes.length > 0 && (
          <ul className="space-y-1">
            {form.newAlternateCodes.map((alt, index) => {
              const src = backendTechnicalSources.find(
                (s) => s.id === alt.technicalSourceId,
              )
              return (
                <li
                  key={`${alt.alternateCode}-${index}`}
                  className="flex items-center justify-between rounded-lg border border-[#0D9488]/30 bg-white px-2.5 py-1.5 text-xs"
                >
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <strong className="font-mono">{alt.alternateCode}</strong>
                    {index === 0 && (
                      <span className="rounded bg-[#0D9488]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#0D9488]">
                        Más reciente
                      </span>
                    )}
                    ·{' '}
                    <span className="text-[#0D9488]">
                      {src?.title ?? `Fuente #${alt.technicalSourceId}`}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveDraftAlternateCode(index)}
                    aria-label="Eliminar código alterno"
                    className="text-slate-400 hover:text-[#7A1622]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Compatibilidad por vehículo / año y Fuente Técnica */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
          <div>
            <span className="font-semibold text-slate-800">
              Aplicación Universal Verificada
            </span>
            <p className="text-[11px] text-slate-500">
              Actívalo para repuestos o fluidos compatibles con cualquier
              vehículo de su categoría.
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.compatibilityScope === 'universal'}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                compatibilityScope: e.target.checked ? 'universal' : 'specific',
              }))
            }
            className="h-4 w-4 rounded border-slate-300 text-[#0D9488] focus:ring-[#0D9488]"
          />
        </label>

        {form.compatibilityScope === 'universal' ? (
          <p className="rounded-lg border border-[#0D9488]/30 bg-[#0D9488]/5 px-3 py-2 text-xs font-medium text-[#0D9488]">
            Este repuesto se guardará como{' '}
            <strong>Aplicación Universal</strong> y aparecerá en búsquedas por
            vehículo sin requerir compatibilidades específicas.
          </p>
        ) : (
          <>
            {editingId && (rawProduct?.productCompatibilities?.length ?? 0) > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-slate-600">
                  Compatibilidades registradas:
                </p>
                {compatAuditSummary && (
                  <div
                    role="status"
                    className="rounded-lg border border-[#0D9488]/30 bg-[#0D9488]/5 p-2.5 text-[11px] text-slate-800"
                  >
                    <p className="font-bold text-[#0D9488]">
                      Auditoría de actualización de compatibilidad
                    </p>
                    <p>
                      <strong>Usuario:</strong> {compatAuditSummary.user} ·{' '}
                      <strong>Fecha:</strong> {compatAuditSummary.date}
                    </p>
                    <p>
                      <strong>Anterior:</strong>{' '}
                      {compatAuditSummary.previousValue} →{' '}
                      <strong>Nuevo:</strong> {compatAuditSummary.nextValue}
                    </p>
                  </div>
                )}
                <ul className="space-y-1.5">
                  {rawProduct?.productCompatibilities?.map((comp) => {
                    const targetLabel = comp.car
                      ? `${comp.car.carModel.carBrand.name} ${comp.car.carModel.name} (${comp.car.yearFrom}${comp.car.yearTo ? `–${comp.car.yearTo}` : '+'}) · ${comp.car.engine.code}`
                      : comp.engine
                        ? `Motor ${comp.engine.code} (${comp.engine.displacementL}L)`
                        : 'Vehículo / Motor registrado'
                    const verifier =
                      comp.verifiedByUser?.fullName ||
                      comp.verifiedByUser?.email ||
                      `Usuario #${comp.verifiedBy}`
                    const isEditingThisCompat = editingCompatId === comp.id

                    return (
                      <li
                        key={comp.id}
                        className="space-y-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-800">
                              {targetLabel}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {comp.determinantVariableValue
                                ? `${selectedBackendCategory?.determinantVariableName ?? 'Especificación'}: ${comp.determinantVariableValue} · `
                                : ''}
                              Fuente:{' '}
                              <strong className="text-[#0D9488]">
                                {comp.technicalSource?.title ??
                                  `#${comp.technicalSourceId}`}
                              </strong>
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                              Verificado por: {verifier} ·{' '}
                              {formatAuditDate(comp.createdAt)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onStartEditCompatibility(comp)}
                              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:border-[#7A1622] hover:text-[#7A1622]"
                            >
                              Editar
                            </button>
                          </div>
                        </div>

                        {isEditingThisCompat && (
                          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                              <select
                                aria-label="Editar fuente técnica de compatibilidad"
                                value={editCompatSourceId}
                                onChange={(e) =>
                                  setEditCompatSourceId(e.target.value)
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                              >
                                <option value="">
                                  Fuente técnica obligatoria *
                                </option>
                                {backendTechnicalSources.map((src) => (
                                  <option key={src.id} value={src.id}>
                                    {src.title}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                list={
                                  isPositionDeterminant(
                                    selectedBackendCategory?.determinantVariableName,
                                  )
                                    ? 'catalog-position-suggestions'
                                    : undefined
                                }
                                value={editCompatDeterminantValue}
                                onChange={(e) =>
                                  setEditCompatDeterminantValue(e.target.value)
                                }
                                placeholder={
                                  selectedBackendCategory?.determinantVariableName ??
                                  'Variable determinante'
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                              />
                              <input
                                type="text"
                                value={editCompatNotes}
                                onChange={(e) =>
                                  setEditCompatNotes(e.target.value)
                                }
                                placeholder="Notas"
                                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                              />
                            </div>
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingCompatId(null)}
                                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                disabled={isUpdatingCompat}
                                onClick={() =>
                                  void onSaveCompatibilityEdit(comp)
                                }
                                className="rounded bg-[#0D9488] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0B7D72] disabled:opacity-50"
                              >
                                {isUpdatingCompat
                                  ? 'Guardando...'
                                  : 'Guardar compatibilidad'}
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            <div className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold text-slate-700">
                Añadir compatibilidad verificada:
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="space-y-1">
                  <select
                    aria-label="Marca de vehículo"
                    value={compatBrandId}
                    onFocus={() => clearFieldError('compatBrandId')}
                    onChange={(e) => {
                      clearFieldError('compatBrandId')
                      clearFieldError('compatTarget')
                      setCompatBrandId(e.target.value)
                      setCompatModelId('')
                      setCompatCarId('')
                    }}
                    className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none ${getFieldBorderClass('compatBrandId')}`}
                  >
                    <option value="">Seleccionar marca *</option>
                    {compatBrands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.compatBrandId && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.compatBrandId}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <select
                    aria-label="Modelo de vehículo"
                    value={compatModelId}
                    disabled={!compatBrandId}
                    onFocus={() => clearFieldError('compatModelId')}
                    onChange={(e) => {
                      clearFieldError('compatModelId')
                      clearFieldError('compatTarget')
                      setCompatModelId(e.target.value)
                      setCompatCarId('')
                    }}
                    className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${getFieldBorderClass('compatModelId')}`}
                  >
                    <option value="">Seleccionar modelo *</option>
                    {compatModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.compatModelId && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.compatModelId}
                    </p>
                  )}
                </div>

                <select
                  aria-label="Vehículo y año"
                  value={compatCarId}
                  disabled={!compatBrandId || !compatModelId}
                  onFocus={() => clearFieldError('compatTarget')}
                  onChange={(e) => {
                    clearFieldError('compatTarget')
                    setCompatCarId(e.target.value)
                    if (e.target.value) {
                      setCompatEngineId('')
                    }
                  }}
                  className={`h-fit rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${getFieldBorderClass('compatTarget')}`}
                >
                  <option value="">Año / versión (opcional)...</option>
                  {compatCarsForSelection.map((car) => {
                    const yearLabel = car.yearTo
                      ? `${car.yearFrom}–${car.yearTo}`
                      : `${car.yearFrom}+`
                    const trimPart = car.versionTrim
                      ? ` · ${car.versionTrim}`
                      : ''
                    const transPart = car.transmission
                      ? ` · ${car.transmission}`
                      : ''
                    return (
                      <option key={car.id} value={car.id}>
                        {yearLabel} · {car.engine.code}{' '}
                        {car.engine.displacementL}L{trimPart}
                        {transPart}
                      </option>
                    )
                  })}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <select
                    aria-label="Motorización directa"
                    value={compatEngineId}
                    disabled={Boolean(compatCarId)}
                    onFocus={() => clearFieldError('compatTarget')}
                    onChange={(e) => {
                      clearFieldError('compatTarget')
                      setCompatEngineId(e.target.value)
                    }}
                    className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 ${getFieldBorderClass('compatTarget')}`}
                  >
                    <option value="">O aplicar a toda motorización...</option>
                    {backendEngines.map((eng) => (
                      <option key={eng.id} value={eng.id}>
                        {eng.code} · {eng.displacementL}L ({eng.fuelType})
                      </option>
                    ))}
                  </select>
                  {fieldErrors.compatTarget && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.compatTarget}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <select
                    aria-label="Fuente técnica de compatibilidad"
                    value={compatSourceId}
                    onFocus={() => clearFieldError('compatSourceId')}
                    onChange={(e) => {
                      clearFieldError('compatSourceId')
                      setCompatSourceId(e.target.value)
                    }}
                    className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none ${getFieldBorderClass('compatSourceId')}`}
                  >
                    <option value="">Seleccionar fuente técnica *</option>
                    {backendTechnicalSources.map((src) => (
                      <option key={src.id} value={src.id}>
                        {src.title}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.compatSourceId && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.compatSourceId}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-3">
                {selectedBackendCategory?.determinantVariableName && (
                  <label className="block space-y-1 text-[11px]">
                    <span className="font-semibold text-slate-700">
                      {selectedBackendCategory.determinantVariableName}{' '}
                      <span className="text-[#7A1622]">*</span>
                    </span>
                    <input
                      type="text"
                      list={
                        isPositionDeterminant(
                          selectedBackendCategory?.determinantVariableName,
                        )
                          ? 'catalog-position-suggestions'
                          : undefined
                      }
                      value={compatDeterminantValue}
                      onFocus={() => clearFieldError('compatDeterminantValue')}
                      onChange={(e) => {
                        clearFieldError('compatDeterminantValue')
                        setCompatDeterminantValue(e.target.value)
                      }}
                      placeholder="Ej. Delantero, 275 mm..."
                      className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none ${getFieldBorderClass('compatDeterminantValue')}`}
                    />
                    {fieldErrors.compatDeterminantValue && (
                      <p className="text-[11px] font-medium text-red-600">
                        {fieldErrors.compatDeterminantValue}
                      </p>
                    )}
                    {isPositionDeterminant(
                      selectedBackendCategory?.determinantVariableName,
                    ) && (
                      <datalist id="catalog-position-suggestions">
                        {POSITION_SUGGESTIONS.map((option) => (
                          <option key={option} value={option} />
                        ))}
                      </datalist>
                    )}
                  </label>
                )}
                <input
                  type="text"
                  value={compatNotes}
                  onChange={(e) => setCompatNotes(e.target.value)}
                  placeholder="Notas técnicas (opcional)"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 sm:col-span-1"
                />
                <button
                  type="button"
                  onClick={onAddCompatibility}
                  className="rounded-lg border border-[#0D9488] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-[#0D9488]/10"
                >
                  + Añadir compatibilidad
                </button>
              </div>

              {form.newCompatibilities.length > 0 && (
                <ul className="space-y-1 pt-1">
                  {form.newCompatibilities.map((comp, index) => {
                    const car = backendCars.find((c) => c.id === comp.carId)
                    const eng = backendEngines.find(
                      (e) => e.id === comp.engineId,
                    )
                    const src = backendTechnicalSources.find(
                      (s) => s.id === comp.technicalSourceId,
                    )
                    const label = car
                      ? `${car.carModel.carBrand.name} ${car.carModel.name} (${car.yearFrom}${car.yearTo ? `–${car.yearTo}` : '+'})`
                      : eng
                        ? `Motor ${eng.code} ${eng.displacementL}L`
                        : 'Compatibilidad'
                    return (
                      <li
                        key={`${comp.carId}-${comp.engineId}-${index}`}
                        className="flex items-center justify-between rounded-lg border border-[#0D9488]/30 bg-[#0D9488]/5 px-2.5 py-1.5 text-xs"
                      >
                        <span>
                          <strong>{label}</strong> ·{' '}
                          {comp.determinantVariableValue
                            ? `${comp.determinantVariableValue} · `
                            : ''}
                          <span className="text-[#0D9488]">
                            {src?.title ?? `Fuente #${comp.technicalSourceId}`}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveDraftCompatibility(index)}
                          aria-label="Eliminar compatibilidad"
                          className="text-slate-400 hover:text-[#7A1622]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
