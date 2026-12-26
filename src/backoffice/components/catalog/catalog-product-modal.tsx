import { ChevronDown, Plus, Search, Trash2, X } from 'lucide-react'
import { useRef, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import {
  createBackendManufacturer,
  type BackendCar,
  type BackendEngine,
  type BackendManufacturer,
  type BackendProduct,
  type BackendProductCategory,
  type BackendTechnicalSource,
  type BackendUnitMeasure,
} from '../../../common/api/domains/catalog-api'
import { toHomologatedAppError } from '../../../common/api/graphql-client'
import { HomologatedErrorAlert } from '../../../common/components/homologated-error-alert'
import type { AppError } from '../../../common/types/operational'
import { convertUsdToVes, formatVes } from '../../../common/utils/currency'
import type { CatalogProduct } from '../../types/operations'
import { SearchableFilterCombobox } from '../searchable-filter-combobox'
import {
  CatalogCompatibilitySection,
  type CompatAuditSummary,
} from './catalog-compatibility-section'
import {
  EXPLICIT_CATEGORIES,
  computeMarginFromPrice,
  computePriceFromMargin,
  hasAlphabeticChars,
  sanitizeText,
  type ProductFormState,
} from './catalog-constants'

export interface CatalogProductModalProps {
  isOpen: boolean
  editingId: string | null
  form: ProductFormState
  setForm: Dispatch<SetStateAction<ProductFormState>>
  rawProduct?: BackendProduct
  products: ReadonlyArray<CatalogProduct>
  accessToken: string | null
  bcvRateValue: string
  backendManufacturers: ReadonlyArray<BackendManufacturer>
  setBackendManufacturers: Dispatch<SetStateAction<BackendManufacturer[]>>
  manufacturerQuery: string
  setManufacturerQuery: (value: string) => void
  manufacturerDropdownOpen: boolean
  setManufacturerDropdownOpen: (open: boolean) => void
  isCreatingManufacturer: boolean
  setIsCreatingManufacturer: (creating: boolean) => void
  backendCategories: ReadonlyArray<BackendProductCategory>
  categoryQuery: string
  setCategoryQuery: (value: string) => void
  categoryDropdownOpen: boolean
  setCategoryDropdownOpen: (open: boolean) => void
  selectedBackendCategory: BackendProductCategory | null
  backendUnitMeasures: ReadonlyArray<BackendUnitMeasure>
  backendTechnicalSources: ReadonlyArray<BackendTechnicalSource>
  backendCars: ReadonlyArray<BackendCar>
  backendEngines: ReadonlyArray<BackendEngine>
  compatBrands: ReadonlyArray<{ id: string; name: string }>
  compatModels: ReadonlyArray<{ id: string; name: string }>
  compatCarsForSelection: ReadonlyArray<BackendCar>
  equivalenceProductLookup: {
    options: string[]
    idToLabel: Map<string, string>
    labelToId: Map<string, string>
  }
  fieldErrors: Record<string, string>
  clearFieldError: (key: string) => void
  getFieldBorderClass: (key: string, focusColor?: string) => string
  modalError: AppError | null
  setModalError: (err: AppError | null) => void
  isSaving: boolean
  showEquivalencesAccordion: boolean
  setShowEquivalencesAccordion: Dispatch<SetStateAction<boolean>>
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
  draftEqProductId: string
  setDraftEqProductId: (value: string) => void
  draftEqSourceId: string
  setDraftEqSourceId: (value: string) => void
  draftEqBidirectional: boolean
  setDraftEqBidirectional: (value: boolean) => void
  draftEqNotes: string
  setDraftEqNotes: (value: string) => void
  onAddRealEquivalence: () => void
  onRemoveDraftEquivalence: (index: number) => void
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>
}

/**
 * Modal unificado de creación y edición de repuesto (3 secciones estructuradas).
 */
export function CatalogProductModal({
  isOpen,
  editingId,
  form,
  setForm,
  rawProduct,
  products,
  accessToken,
  bcvRateValue,
  backendManufacturers,
  setBackendManufacturers,
  manufacturerQuery,
  setManufacturerQuery,
  manufacturerDropdownOpen,
  setManufacturerDropdownOpen,
  isCreatingManufacturer,
  setIsCreatingManufacturer,
  backendCategories,
  categoryQuery,
  setCategoryQuery,
  categoryDropdownOpen,
  setCategoryDropdownOpen,
  selectedBackendCategory,
  backendUnitMeasures,
  backendTechnicalSources,
  backendCars,
  backendEngines,
  compatBrands,
  compatModels,
  compatCarsForSelection,
  equivalenceProductLookup,
  fieldErrors,
  clearFieldError,
  getFieldBorderClass,
  modalError,
  setModalError,
  isSaving,
  showEquivalencesAccordion,
  setShowEquivalencesAccordion,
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
  draftEqProductId,
  setDraftEqProductId,
  draftEqSourceId,
  setDraftEqSourceId,
  draftEqBidirectional,
  setDraftEqBidirectional,
  draftEqNotes,
  setDraftEqNotes,
  onAddRealEquivalence,
  onRemoveDraftEquivalence,
  onClose,
  onSubmit,
}: CatalogProductModalProps) {
  const manufacturerInputRef = useRef<HTMLInputElement>(null)
  const categoryInputRef = useRef<HTMLInputElement>(null)

  if (!isOpen) {
    return null
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="catalog-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <h2
            id="catalog-modal-title"
            className="text-lg font-bold text-slate-900"
          >
            {editingId
              ? `Editar Repuesto (${form.sku})`
              : 'Registrar Nuevo Repuesto'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={onSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {/* 1. Identificación y Precios */}
            <section className="space-y-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                1. Identificación y Precios
              </h3>

              {/* Datos base del repuesto */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Código interno *
                  </span>
                  <input
                    type="text"
                    value={form.sku}
                    onFocus={() => clearFieldError('sku')}
                    onChange={(e) => {
                      clearFieldError('sku')
                      setForm((prev) => ({ ...prev, sku: e.target.value }))
                    }}
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('sku')}`}
                  />
                  {fieldErrors.sku && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.sku}
                    </p>
                  )}
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Código de fábrica / OEM (más reciente) *
                  </span>
                  <input
                    type="text"
                    value={form.oemCode}
                    onFocus={() => clearFieldError('oemCode')}
                    onChange={(e) => {
                      clearFieldError('oemCode')
                      setForm((prev) => ({ ...prev, oemCode: e.target.value }))
                    }}
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('oemCode')}`}
                  />
                  {fieldErrors.oemCode && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.oemCode}
                    </p>
                  )}
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700">
                  Nombre del repuesto *
                </span>
                <input
                  type="text"
                  value={form.name}
                  placeholder="Ej. Aceite 15W40 Mineral 1L o Juego de pastillas 4 piezas"
                  onFocus={() => clearFieldError('name')}
                  onChange={(e) => {
                    clearFieldError('name')
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }}
                  className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('name')}`}
                />
                {fieldErrors.name && (
                  <p className="text-[11px] font-medium text-red-600">
                    {fieldErrors.name}
                  </p>
                )}
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="relative space-y-1 text-xs">
                  <span className="block font-semibold text-slate-700">
                    Marca fabricante *
                  </span>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      ref={manufacturerInputRef}
                      type="text"
                      role="combobox"
                      aria-expanded={manufacturerDropdownOpen}
                      aria-label="Marca fabricante"
                      value={
                        manufacturerDropdownOpen ? manufacturerQuery : form.brand
                      }
                      onFocus={(e) => {
                        clearFieldError('manufacturerId')
                        setManufacturerDropdownOpen(true)
                        setManufacturerQuery(form.brand)
                        e.currentTarget.select()
                      }}
                      onBlur={() => {
                        setTimeout(() => {
                          setManufacturerDropdownOpen(false)
                          setManufacturerQuery('')
                        }, 150)
                      }}
                      onChange={(e) => {
                        clearFieldError('manufacturerId')
                        setManufacturerQuery(e.target.value)
                        if (!manufacturerDropdownOpen) {
                          setManufacturerDropdownOpen(true)
                        }
                      }}
                      placeholder="Buscar o crear fabricante..."
                      className={`w-full rounded-lg border bg-white py-2 pl-8 pr-3 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('manufacturerId')}`}
                    />
                  </div>
                  {manufacturerDropdownOpen &&
                    (() => {
                      const cleanQuery = sanitizeText(manufacturerQuery)
                      const qLower = cleanQuery.toLowerCase()
                      const isShowingSelected =
                        Boolean(form.brand) &&
                        qLower === form.brand.trim().toLowerCase()
                      const filteredMfrs = backendManufacturers.filter(
                        (m) =>
                          m.isActive &&
                          (!qLower ||
                            isShowingSelected ||
                            m.name.toLowerCase().includes(qLower)),
                      )
                      const exactMatch = backendManufacturers.some(
                        (m) => m.name.toLowerCase() === qLower,
                      )
                      const canQuickCreate =
                        Boolean(cleanQuery) &&
                        hasAlphabeticChars(cleanQuery) &&
                        !exactMatch &&
                        Boolean(accessToken)

                      return (
                        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-52 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                          {filteredMfrs.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault()
                                clearFieldError('manufacturerId')
                                setForm((prev) => ({
                                  ...prev,
                                  manufacturerId: m.id,
                                  brand: m.name,
                                }))
                                setManufacturerQuery('')
                                setManufacturerDropdownOpen(false)
                                manufacturerInputRef.current?.blur()
                              }}
                              className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-slate-100 ${
                                form.manufacturerId === m.id
                                  ? 'bg-[#7A1622]/5 font-semibold text-[#7A1622]'
                                  : 'text-slate-700'
                              }`}
                            >
                              <span>{m.name}</span>
                            </button>
                          ))}

                          {filteredMfrs.length === 0 && !canQuickCreate && (
                            <p className="px-3 py-2 text-[11px] text-slate-500">
                              Sin fabricantes coincidentes.
                            </p>
                          )}

                          {canQuickCreate && (
                            <button
                              type="button"
                              disabled={isCreatingManufacturer}
                              onMouseDown={async (e) => {
                                e.preventDefault()
                                if (!accessToken || isCreatingManufacturer) {
                                  return
                                }
                                setIsCreatingManufacturer(true)
                                setModalError(null)
                                try {
                                  const created =
                                    await createBackendManufacturer(
                                      cleanQuery,
                                      accessToken,
                                    )
                                  setBackendManufacturers((prev) =>
                                    [...prev, created].sort((a, b) =>
                                      a.name.localeCompare(b.name, 'es'),
                                    ),
                                  )
                                  setForm((prev) => ({
                                    ...prev,
                                    manufacturerId: created.id,
                                    brand: created.name,
                                  }))
                                  clearFieldError('manufacturerId')
                                  setManufacturerQuery('')
                                  setManufacturerDropdownOpen(false)
                                  manufacturerInputRef.current?.blur()
                                } catch (err) {
                                  setModalError(
                                    toHomologatedAppError(
                                      err,
                                      'No se pudo crear el fabricante en el servidor.',
                                    ),
                                  )
                                } finally {
                                  setIsCreatingManufacturer(false)
                                }
                              }}
                              className="flex w-full items-center gap-1.5 border-t border-slate-100 px-3 py-2 text-left text-xs font-semibold text-[#0D9488] hover:bg-[#0D9488]/10 disabled:opacity-60"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>
                                {isCreatingManufacturer
                                  ? 'Creando fabricante...'
                                  : `Crear fabricante "${cleanQuery}"`}
                              </span>
                            </button>
                          )}
                        </div>
                      )
                    })()}
                  {fieldErrors.manufacturerId && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.manufacturerId}
                    </p>
                  )}
                </div>

                <div className="relative space-y-1 text-xs">
                  <span className="block font-semibold text-slate-700">
                    Categoría *
                  </span>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      ref={categoryInputRef}
                      type="text"
                      role="combobox"
                      aria-expanded={categoryDropdownOpen}
                      aria-label="Categoría"
                      value={categoryDropdownOpen ? categoryQuery : form.category}
                      onFocus={(e) => {
                        clearFieldError('categoryId')
                        setCategoryDropdownOpen(true)
                        setCategoryQuery(form.category)
                        e.currentTarget.select()
                      }}
                      onBlur={() => {
                        window.setTimeout(() => {
                          setCategoryDropdownOpen(false)
                          setCategoryQuery('')
                        }, 150)
                      }}
                      onChange={(e) => {
                        clearFieldError('categoryId')
                        setCategoryQuery(e.target.value)
                        if (!categoryDropdownOpen) {
                          setCategoryDropdownOpen(true)
                        }
                      }}
                      placeholder="Buscar o escribir categoría..."
                      className={`w-full rounded-lg border bg-white py-2 pl-8 pr-3 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('categoryId')}`}
                    />
                  </div>
                  {categoryDropdownOpen &&
                    (() => {
                      const cleanQuery = sanitizeText(categoryQuery)
                      const qLower = cleanQuery.toLowerCase()
                      const isShowingSelected =
                        Boolean(form.category) &&
                        qLower === form.category.trim().toLowerCase()
                      const categoryItems =
                        backendCategories.length > 0
                          ? backendCategories.map((c) => ({
                              id: c.id,
                              name: c.name,
                              determinantVariableName:
                                c.determinantVariableName,
                            }))
                          : EXPLICIT_CATEGORIES.map((name) => ({
                              id: '',
                              name,
                              determinantVariableName: null,
                            }))
                      const filteredCategories = categoryItems.filter(
                        (cat) =>
                          !qLower ||
                          isShowingSelected ||
                          cat.name.toLowerCase().includes(qLower),
                      )
                      const exactMatch = categoryItems.some(
                        (cat) => cat.name.toLowerCase() === qLower,
                      )
                      const canUseNewCategory =
                        Boolean(cleanQuery) &&
                        hasAlphabeticChars(cleanQuery) &&
                        !exactMatch

                      return (
                        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-52 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                          {filteredCategories.map((cat) => (
                            <button
                              key={cat.id || cat.name}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault()
                                clearFieldError('categoryId')
                                setForm((prev) => ({
                                  ...prev,
                                  categoryId: cat.id,
                                  category: cat.name,
                                }))
                                setCategoryQuery('')
                                setCategoryDropdownOpen(false)
                                categoryInputRef.current?.blur()
                              }}
                              className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-slate-100 ${
                                (cat.id && form.categoryId === cat.id) ||
                                (!cat.id && form.category === cat.name)
                                  ? 'bg-[#7A1622]/5 font-semibold text-[#7A1622]'
                                  : 'text-slate-700'
                              }`}
                            >
                              <span>{cat.name}</span>
                              {cat.determinantVariableName && (
                                <span className="text-[10px] text-slate-400">
                                  {cat.determinantVariableName}
                                </span>
                              )}
                            </button>
                          ))}

                          {filteredCategories.length === 0 &&
                            !canUseNewCategory && (
                              <p className="px-3 py-2 text-[11px] text-slate-500">
                                Sin categorías coincidentes.
                              </p>
                            )}

                          {canUseNewCategory && (
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault()
                                clearFieldError('categoryId')
                                setForm((prev) => ({
                                  ...prev,
                                  categoryId: '',
                                  category: cleanQuery,
                                }))
                                setCategoryQuery('')
                                setCategoryDropdownOpen(false)
                                categoryInputRef.current?.blur()
                              }}
                              className="flex w-full items-center gap-1.5 border-t border-slate-100 px-3 py-2 text-left text-xs font-semibold text-[#0D9488] hover:bg-[#0D9488]/10"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>
                                Usar categoría &ldquo;{cleanQuery}&rdquo;
                              </span>
                            </button>
                          )}
                        </div>
                      )
                    })()}
                  {fieldErrors.categoryId && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.categoryId}
                    </p>
                  )}
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Unidad de Medida *
                  </span>
                  <select
                    value={form.unitMeasureId}
                    onFocus={() => clearFieldError('unitMeasureId')}
                    onChange={(e) => {
                      clearFieldError('unitMeasureId')
                      setForm((prev) => ({
                        ...prev,
                        unitMeasureId: e.target.value,
                      }))
                    }}
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${getFieldBorderClass('unitMeasureId')}`}
                  >
                    {backendUnitMeasures.length === 0 ? (
                      <option value="">Unidad estándar</option>
                    ) : (
                      backendUnitMeasures.map((um) => (
                        <option key={um.id} value={um.id}>
                          {um.code} — {um.name}
                        </option>
                      ))
                    )}
                  </select>
                  {fieldErrors.unitMeasureId && (
                    <p className="text-[11px] font-medium text-red-600">
                      {fieldErrors.unitMeasureId}
                    </p>
                  )}
                </label>
              </div>

              {/* Precios y cálculo automático de margen */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">
                      Costo USD
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.costUsd}
                      onFocus={() => clearFieldError('costUsd')}
                      onChange={(e) => {
                        clearFieldError('costUsd')
                        const nextCost = e.target.value
                        setForm((prev) => ({
                          ...prev,
                          costUsd: nextCost,
                          marginPercent: computeMarginFromPrice(
                            nextCost,
                            prev.priceUsd,
                          ),
                        }))
                      }}
                      className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none ${getFieldBorderClass('costUsd')}`}
                    />
                    {fieldErrors.costUsd && (
                      <p className="text-[11px] font-medium text-red-600">
                        {fieldErrors.costUsd}
                      </p>
                    )}
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">
                      Precio Venta USD *
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.priceUsd}
                      onFocus={() => clearFieldError('priceUsd')}
                      onChange={(e) => {
                        clearFieldError('priceUsd')
                        const nextPrice = e.target.value
                        setForm((prev) => ({
                          ...prev,
                          priceUsd: nextPrice,
                          marginPercent: computeMarginFromPrice(
                            prev.costUsd,
                            nextPrice,
                          ),
                        }))
                      }}
                      className={`w-full rounded-lg border bg-white px-3 py-2 text-sm font-bold text-slate-900 tabular-nums focus:outline-none ${getFieldBorderClass('priceUsd')}`}
                    />
                    {fieldErrors.priceUsd && (
                      <p className="text-[11px] font-medium text-red-600">
                        {fieldErrors.priceUsd}
                      </p>
                    )}
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">
                      Margen (%)
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      value={form.marginPercent}
                      onChange={(e) => {
                        const rawMargin = e.target.value
                        const nextMargin =
                          rawMargin.trim() === '' ? 0 : Number(rawMargin)
                        if (!Number.isFinite(nextMargin)) {
                          return
                        }
                        setForm((prev) => ({
                          ...prev,
                          marginPercent: nextMargin,
                          priceUsd: computePriceFromMargin(
                            prev.costUsd,
                            nextMargin,
                          ),
                        }))
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#0D9488] tabular-nums focus:border-[#0D9488] focus:outline-none"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px]">
                  <span className="text-slate-600">
                    Precio en Bs. (BCV {bcvRateValue}):{' '}
                    <strong className="font-bold text-[#0D9488] tabular-nums">
                      {formatVes(
                        convertUsdToVes(
                          String(Number(form.priceUsd) || 0),
                          bcvRateValue,
                        ),
                      )}
                    </strong>
                  </span>
                  {Number(form.priceUsd) > 0 &&
                    Number(form.priceUsd) < Number(form.costUsd) && (
                      <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                        Atención: El precio de venta es menor al costo.
                      </span>
                    )}
                </div>
              </div>
            </section>

            {/* 2. Códigos Alternos y Compatibilidad Vehicular */}
            <CatalogCompatibilitySection
              editingId={editingId}
              rawProduct={rawProduct}
              form={form}
              setForm={setForm}
              selectedBackendCategory={selectedBackendCategory}
              backendTechnicalSources={backendTechnicalSources}
              backendCars={backendCars}
              backendEngines={backendEngines}
              compatBrands={compatBrands}
              compatModels={compatModels}
              compatCarsForSelection={compatCarsForSelection}
              fieldErrors={fieldErrors}
              clearFieldError={clearFieldError}
              getFieldBorderClass={getFieldBorderClass}
              draftAltCode={draftAltCode}
              setDraftAltCode={setDraftAltCode}
              draftAltSourceId={draftAltSourceId}
              setDraftAltSourceId={setDraftAltSourceId}
              onAddAlternateCode={onAddAlternateCode}
              onRemoveDraftAlternateCode={onRemoveDraftAlternateCode}
              editingCompatId={editingCompatId}
              setEditingCompatId={setEditingCompatId}
              editCompatSourceId={editCompatSourceId}
              setEditCompatSourceId={setEditCompatSourceId}
              editCompatDeterminantValue={editCompatDeterminantValue}
              setEditCompatDeterminantValue={setEditCompatDeterminantValue}
              editCompatNotes={editCompatNotes}
              setEditCompatNotes={setEditCompatNotes}
              isUpdatingCompat={isUpdatingCompat}
              compatAuditSummary={compatAuditSummary}
              onStartEditCompatibility={onStartEditCompatibility}
              onSaveCompatibilityEdit={onSaveCompatibilityEdit}
              compatBrandId={compatBrandId}
              setCompatBrandId={setCompatBrandId}
              compatModelId={compatModelId}
              setCompatModelId={setCompatModelId}
              compatCarId={compatCarId}
              setCompatCarId={setCompatCarId}
              compatEngineId={compatEngineId}
              setCompatEngineId={setCompatEngineId}
              compatSourceId={compatSourceId}
              setCompatSourceId={setCompatSourceId}
              compatDeterminantValue={compatDeterminantValue}
              setCompatDeterminantValue={setCompatDeterminantValue}
              compatNotes={compatNotes}
              setCompatNotes={setCompatNotes}
              onAddCompatibility={onAddCompatibility}
              onRemoveDraftCompatibility={onRemoveDraftCompatibility}
            />

            {/* 3. Equivalencias Cruzadas (acordeón opcional) */}
            <section className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                3. Equivalencias Cruzadas
              </h3>
              <div className="rounded-xl border border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={() => setShowEquivalencesAccordion((prev) => !prev)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100/70"
                >
                  <span>
                    + Equivalencias entre repuestos del catálogo (opcional)
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 transition-transform ${
                      showEquivalencesAccordion ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showEquivalencesAccordion && (
                  <div className="space-y-2.5 border-t border-slate-200 p-3.5">
                    {editingId &&
                      ((rawProduct?.productEquivalencesAsProduct?.length ?? 0) >
                        0 ||
                        (rawProduct?.productEquivalencesAsEquivalentProduct
                          ?.length ?? 0) > 0) && (
                        <ul className="space-y-1">
                          {rawProduct?.productEquivalencesAsProduct?.map(
                            (eq) => (
                              <li
                                key={eq.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                              >
                                <span>
                                  <strong className="font-mono">
                                    {eq.equivalentProduct?.internalSku ??
                                      eq.equivalentProductId}
                                  </strong>{' '}
                                  · {eq.equivalentProduct?.name ?? 'Equivalente'}{' '}
                                  (
                                  {eq.isBidirectional
                                    ? 'Bidireccional'
                                    : 'Unidireccional'}
                                  )
                                </span>
                                <span className="text-[11px] font-medium text-[#0D9488]">
                                  {eq.technicalSource?.title ??
                                    `Fuente #${eq.technicalSourceId}`}
                                </span>
                              </li>
                            ),
                          )}
                          {rawProduct?.productEquivalencesAsEquivalentProduct?.map(
                            (eq) => (
                              <li
                                key={eq.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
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
                            ),
                          )}
                        </ul>
                      )}

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="space-y-1">
                        <div
                          className={
                            fieldErrors.eqProductId
                              ? 'rounded-lg ring-2 ring-red-500/40'
                              : ''
                          }
                        >
                          <SearchableFilterCombobox
                            options={equivalenceProductLookup.options}
                            value={
                              equivalenceProductLookup.idToLabel.get(
                                draftEqProductId,
                              ) ?? 'ALL'
                            }
                            allLabel="Seleccionar producto equivalente..."
                            placeholder="Buscar por código, OEM, nombre o marca..."
                            ariaLabel="Producto equivalente"
                            onChange={(selectedLabel) => {
                              clearFieldError('eqProductId')
                              if (selectedLabel === 'ALL') {
                                setDraftEqProductId('')
                                return
                              }
                              setDraftEqProductId(
                                equivalenceProductLookup.labelToId.get(
                                  selectedLabel,
                                ) ?? '',
                              )
                            }}
                          />
                        </div>
                        {fieldErrors.eqProductId && (
                          <p className="text-[11px] font-medium text-red-600">
                            {fieldErrors.eqProductId}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <select
                          aria-label="Fuente técnica de equivalencia"
                          value={draftEqSourceId}
                          onFocus={() => clearFieldError('eqSourceId')}
                          onChange={(e) => {
                            clearFieldError('eqSourceId')
                            setDraftEqSourceId(e.target.value)
                          }}
                          className={`w-full rounded-lg border bg-white px-2.5 py-2 text-xs text-slate-900 focus:outline-none ${getFieldBorderClass('eqSourceId')}`}
                        >
                          <option value="">
                            Seleccionar fuente técnica *
                          </option>
                          {backendTechnicalSources.map((src) => (
                            <option key={src.id} value={src.id}>
                              {src.title}
                            </option>
                          ))}
                        </select>
                        {fieldErrors.eqSourceId && (
                          <p className="text-[11px] font-medium text-red-600">
                            {fieldErrors.eqSourceId}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={draftEqBidirectional}
                          onChange={(e) =>
                            setDraftEqBidirectional(e.target.checked)
                          }
                          className="rounded border-slate-300 text-[#0D9488]"
                        />
                        <span>Bidireccional</span>
                      </label>
                      <input
                        type="text"
                        value={draftEqNotes}
                        onChange={(e) => setDraftEqNotes(e.target.value)}
                        placeholder="Notas (ej. Misma rosca y potencia)"
                        className="min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={onAddRealEquivalence}
                        className="rounded-lg border border-[#0D9488] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-[#0D9488]/10"
                      >
                        + Añadir equivalencia
                      </button>
                    </div>

                    {form.newEquivalences.length > 0 && (
                      <ul className="space-y-1 pt-1">
                        {form.newEquivalences.map((eq, index) => {
                          const prod = products.find(
                            (p) => p.id === eq.equivalentProductId,
                          )
                          const src = backendTechnicalSources.find(
                            (s) => s.id === eq.technicalSourceId,
                          )
                          return (
                            <li
                              key={`${eq.equivalentProductId}-${index}`}
                              className="flex items-center justify-between rounded-lg border border-[#0D9488]/30 bg-white px-2.5 py-1.5 text-xs"
                            >
                              <span>
                                <strong className="font-mono">
                                  {prod?.sku ?? eq.equivalentProductId}
                                </strong>{' '}
                                · {prod?.name ?? 'Equivalente'} (
                                {eq.isBidirectional
                                  ? 'Bidireccional'
                                  : 'Unidireccional'}
                                ) ·{' '}
                                <span className="text-[#0D9488]">
                                  {src?.title ??
                                    `Fuente #${eq.technicalSourceId}`}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => onRemoveDraftEquivalence(index)}
                                aria-label="Eliminar equivalencia"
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
                )}
              </div>
            </section>
          </div>

          <div className="sticky bottom-0 z-10 space-y-3 border-t border-slate-200 bg-white px-4 py-3.5 sm:px-6">
            {modalError && (
              <HomologatedErrorAlert
                error={modalError}
                onDismiss={() => setModalError(null)}
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      isActive: e.target.checked,
                    }))
                  }
                  className="rounded border-slate-300 text-[#7A1622]"
                />
                <span>Producto activo en catálogo</span>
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
                  disabled={isSaving}
                  className="rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving
                    ? 'Guardando...'
                    : editingId
                      ? 'Guardar Cambios'
                      : 'Crear Producto'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
