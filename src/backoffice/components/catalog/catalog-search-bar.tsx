import {
  ChevronDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import type { Dispatch, RefObject, SetStateAction } from 'react'
import type { CompatibilityScope } from '../../types/operations'
import { SearchableFilterCombobox } from '../searchable-filter-combobox'
import {
  COMPATIBILITY_FILTER_LABELS,
  COMPATIBILITY_LABEL_TO_VALUE,
  COMPATIBILITY_OPTIONS,
  STOCK_STATUS_FILTER_LABELS,
  STOCK_STATUS_LABEL_TO_VALUE,
  STOCK_STATUS_OPTIONS,
  type StockStatusFilter,
} from './catalog-constants'

export interface CatalogSearchBarProps {
  wrapperRef: RefObject<HTMLDivElement | null>
  topbarHeight: number
  searchTerm: string
  setSearchTerm: (value: string) => void
  searchSuggestionsOpen: boolean
  setSearchSuggestionsOpen: (open: boolean) => void
  filtersOpen: boolean
  setFiltersOpen: Dispatch<SetStateAction<boolean>>
  activeFilterCount: number
  hasActiveFilters: boolean
  brandFilter: string
  modelFilter: string
  yearFilter: string
  engineFilter: string
  setEngineFilter: (value: string) => void
  categoryFilter: string
  setCategoryFilter: (value: string) => void
  specFilter: string
  setSpecFilter: (value: string) => void
  compatibilityFilter: 'ALL' | CompatibilityScope
  setCompatibilityFilter: (value: 'ALL' | CompatibilityScope) => void
  stockStatusFilter: StockStatusFilter
  setStockStatusFilter: (value: StockStatusFilter) => void
  onlyDeterminant: boolean
  setOnlyDeterminant: (value: boolean) => void
  setCurrentPage: (page: number) => void
  brandOptions: ReadonlyArray<string>
  modelOptions: ReadonlyArray<string>
  yearOptions: ReadonlyArray<string>
  engineOptions: ReadonlyArray<string>
  categoryOptions: ReadonlyArray<string>
  specOptions: ReadonlyArray<string>
  onBrandChange: (nextBrand: string) => void
  onModelChange: (nextModel: string) => void
  onYearChange: (nextYear: string) => void
  onClearAllFilters: () => void
}

/**
 * Barra de búsqueda unificada estilo Odoo con chips, autocompletado y panel desplegable de filtros.
 */
export function CatalogSearchBar({
  wrapperRef,
  topbarHeight,
  searchTerm,
  setSearchTerm,
  searchSuggestionsOpen,
  setSearchSuggestionsOpen,
  filtersOpen,
  setFiltersOpen,
  activeFilterCount,
  hasActiveFilters,
  brandFilter,
  modelFilter,
  yearFilter,
  engineFilter,
  setEngineFilter,
  categoryFilter,
  setCategoryFilter,
  specFilter,
  setSpecFilter,
  compatibilityFilter,
  setCompatibilityFilter,
  stockStatusFilter,
  setStockStatusFilter,
  onlyDeterminant,
  setOnlyDeterminant,
  setCurrentPage,
  brandOptions,
  modelOptions,
  yearOptions,
  engineOptions,
  categoryOptions,
  specOptions,
  onBrandChange,
  onModelChange,
  onYearChange,
  onClearAllFilters,
}: CatalogSearchBarProps) {
  return (
    <div
      ref={wrapperRef}
      style={{ top: `${topbarHeight}px` }}
      className="sticky z-30 -mx-4 bg-slate-50 px-4 pb-3 pt-3 shadow-[0_-24px_0_0_#f8fafc] sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
    >
      <div className="relative rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex min-w-[260px] flex-1 flex-wrap items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 focus-within:border-[#7A1622] focus-within:ring-2 focus-within:ring-[#7A1622]/15">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />

            {brandFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#7A1622]/10 px-2 py-0.5 text-[11px] font-semibold text-[#7A1622]">
                <span>Marca: {brandFilter}</span>
                <button
                  type="button"
                  onClick={() => onBrandChange('ALL')}
                  aria-label="Quitar filtro de marca"
                  className="hover:text-[#61111B]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {modelFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#7A1622]/10 px-2 py-0.5 text-[11px] font-semibold text-[#7A1622]">
                <span>Modelo: {modelFilter}</span>
                <button
                  type="button"
                  onClick={() => onModelChange('ALL')}
                  aria-label="Quitar filtro de modelo"
                  className="hover:text-[#61111B]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {yearFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#7A1622]/10 px-2 py-0.5 text-[11px] font-semibold text-[#7A1622]">
                <span>Año: {yearFilter}</span>
                <button
                  type="button"
                  onClick={() => onYearChange('ALL')}
                  aria-label="Quitar filtro de año"
                  className="hover:text-[#61111B]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {engineFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#0D9488]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0D9488]">
                <span>Motor: {engineFilter}</span>
                <button
                  type="button"
                  onClick={() => {
                    setEngineFilter('ALL')
                    setCurrentPage(1)
                  }}
                  aria-label="Quitar filtro de motorización"
                  className="hover:text-[#0B7D72]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {categoryFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#0D9488]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0D9488]">
                <span>Categoría: {categoryFilter}</span>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('ALL')
                    setCurrentPage(1)
                  }}
                  aria-label="Quitar filtro de categoría"
                  className="hover:text-[#0B7D72]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {specFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                <span>{specFilter}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSpecFilter('ALL')
                    setCurrentPage(1)
                  }}
                  aria-label="Quitar filtro de especificación"
                  className="hover:text-slate-900"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {compatibilityFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                <span>
                  Compatibilidad:{' '}
                  {COMPATIBILITY_FILTER_LABELS[compatibilityFilter]}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCompatibilityFilter('ALL')
                    setCurrentPage(1)
                  }}
                  aria-label="Quitar filtro de compatibilidad"
                  className="hover:text-slate-900"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {stockStatusFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                <span>{STOCK_STATUS_FILTER_LABELS[stockStatusFilter]}</span>
                <button
                  type="button"
                  onClick={() => {
                    setStockStatusFilter('ALL')
                    setCurrentPage(1)
                  }}
                  aria-label="Quitar filtro de disponibilidad"
                  className="hover:text-slate-900"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {onlyDeterminant && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                <span>Con especificación técnica</span>
                <button
                  type="button"
                  onClick={() => {
                    setOnlyDeterminant(false)
                    setCurrentPage(1)
                  }}
                  aria-label="Quitar filtro de especificación técnica"
                  className="hover:text-slate-900"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            <input
              type="search"
              value={searchTerm}
              onFocus={() => setSearchSuggestionsOpen(true)}
              onBlur={() => {
                window.setTimeout(() => setSearchSuggestionsOpen(false), 150)
              }}
              onChange={(event) => {
                setSearchTerm(event.target.value)
                setSearchSuggestionsOpen(true)
                setCurrentPage(1)
              }}
              placeholder="Buscar por código, OEM, repuesto, marca o usar filtros..."
              className="min-w-[180px] flex-1 bg-transparent py-0.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />

            {searchSuggestionsOpen && searchTerm.trim() !== '' && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-xl border border-slate-300 bg-white p-1.5 text-xs shadow-lg">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    setSearchSuggestionsOpen(false)
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                >
                  <span>
                    Buscar texto:{' '}
                    <strong className="text-[#7A1622]">
                      &ldquo;{searchTerm.trim()}&rdquo;
                    </strong>
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400">
                    Enter
                  </span>
                </button>

                <div className="mt-1 border-t border-slate-100 pt-1">
                  {brandOptions
                    .filter((b) =>
                      b
                        .toLowerCase()
                        .includes(searchTerm.trim().toLowerCase()),
                    )
                    .slice(0, 3)
                    .map((b) => (
                      <button
                        key={`sug-brand-${b}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault()
                          onBrandChange(b)
                          setSearchTerm('')
                          setSearchSuggestionsOpen(false)
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-slate-700 hover:bg-[#7A1622]/5"
                      >
                        <span>
                          Filtrar por <strong>Marca</strong>: {b}
                        </span>
                      </button>
                    ))}

                  {modelOptions
                    .filter((m) =>
                      m
                        .toLowerCase()
                        .includes(searchTerm.trim().toLowerCase()),
                    )
                    .slice(0, 3)
                    .map((m) => (
                      <button
                        key={`sug-model-${m}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault()
                          onModelChange(m)
                          setSearchTerm('')
                          setSearchSuggestionsOpen(false)
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-slate-700 hover:bg-[#7A1622]/5"
                      >
                        <span>
                          Filtrar por <strong>Modelo</strong>: {m}
                        </span>
                      </button>
                    ))}

                  {categoryOptions
                    .filter((c) =>
                      c
                        .toLowerCase()
                        .includes(searchTerm.trim().toLowerCase()),
                    )
                    .slice(0, 3)
                    .map((c) => (
                      <button
                        key={`sug-cat-${c}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault()
                          setCategoryFilter(c)
                          setSearchTerm('')
                          setSearchSuggestionsOpen(false)
                          setCurrentPage(1)
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-slate-700 hover:bg-[#0D9488]/10"
                      >
                        <span>
                          Filtrar por <strong>Categoría</strong>: {c}
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFiltersOpen((prev) => !prev)}
              aria-expanded={filtersOpen}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                filtersOpen || activeFilterCount > 0
                  ? 'border-[#7A1622] bg-[#7A1622]/5 text-[#7A1622]'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filtros</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-[#7A1622] px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${filtersOpen ? 'rotate-180' : ''}`}
              />
            </button>

            <button
              type="button"
              disabled={!hasActiveFilters}
              onClick={onClearAllFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#7A1622] hover:text-[#7A1622] disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 disabled:hover:border-slate-200 disabled:hover:text-slate-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Limpiar</span>
            </button>
          </div>
        </div>

        {filtersOpen && (
          <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <SearchableFilterCombobox
                options={brandOptions}
                value={brandFilter}
                allLabel="Todas las marcas"
                placeholder="Buscar marca..."
                ariaLabel="Filtrar por marca"
                onChange={onBrandChange}
              />

              <SearchableFilterCombobox
                options={modelOptions}
                value={modelFilter}
                allLabel="Todos los modelos"
                placeholder="Buscar modelo..."
                ariaLabel="Filtrar por modelo"
                onChange={onModelChange}
              />

              <SearchableFilterCombobox
                options={yearOptions}
                value={yearFilter}
                allLabel="Todos los años"
                placeholder="Buscar año..."
                ariaLabel="Filtrar por año"
                onChange={onYearChange}
              />

              <SearchableFilterCombobox
                options={engineOptions}
                value={engineFilter}
                allLabel="Todas las motorizaciones"
                placeholder="Buscar motor..."
                ariaLabel="Filtrar por motorización"
                onChange={(nextEngine) => {
                  setEngineFilter(nextEngine)
                  setCurrentPage(1)
                }}
              />

              <SearchableFilterCombobox
                options={categoryOptions}
                value={categoryFilter}
                allLabel="Todas las categorías"
                placeholder="Buscar categoría..."
                ariaLabel="Filtrar por categoría"
                onChange={(nextCat) => {
                  setCategoryFilter(nextCat)
                  setCurrentPage(1)
                }}
              />

              <SearchableFilterCombobox
                options={specOptions}
                value={specFilter}
                allLabel="Posición / Especificación"
                placeholder="Buscar especificación / posición..."
                ariaLabel="Filtrar por especificación o posición"
                onChange={(nextSpec) => {
                  setSpecFilter(nextSpec)
                  setCurrentPage(1)
                }}
              />

              <SearchableFilterCombobox
                options={COMPATIBILITY_OPTIONS}
                value={
                  compatibilityFilter === 'ALL'
                    ? 'ALL'
                    : COMPATIBILITY_FILTER_LABELS[compatibilityFilter]
                }
                allLabel="Todas las compatibilidades"
                placeholder="Buscar compatibilidad..."
                ariaLabel="Filtrar por estado de compatibilidad"
                onChange={(nextLabel) => {
                  setCompatibilityFilter(
                    nextLabel === 'ALL'
                      ? 'ALL'
                      : (COMPATIBILITY_LABEL_TO_VALUE[nextLabel] ?? 'ALL'),
                  )
                  setCurrentPage(1)
                }}
              />

              <SearchableFilterCombobox
                options={STOCK_STATUS_OPTIONS}
                value={
                  stockStatusFilter === 'ALL'
                    ? 'ALL'
                    : STOCK_STATUS_FILTER_LABELS[stockStatusFilter]
                }
                allLabel="Disponibilidad: Todos"
                placeholder="Buscar existencias o estado..."
                ariaLabel="Filtrar por existencias o estado"
                onChange={(nextLabel) => {
                  setStockStatusFilter(
                    nextLabel === 'ALL'
                      ? 'ALL'
                      : (STOCK_STATUS_LABEL_TO_VALUE[nextLabel] ?? 'ALL'),
                  )
                  setCurrentPage(1)
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={onlyDeterminant}
                  onChange={(event) => {
                    setOnlyDeterminant(event.target.checked)
                    setCurrentPage(1)
                  }}
                  className="rounded border-slate-300 text-[#7A1622] focus:ring-[#7A1622]"
                />
                <span>Solo con especificación técnica</span>
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
