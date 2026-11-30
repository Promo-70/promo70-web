import { useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  Car,
  Phone,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react'
import karsysHeroImg from '../../assets/karsys-hero.jpg'
import {
  BUSINESS_CONTACT,
  CURRENT_BCV_RATE,
  buildWhatsAppUrl,
} from '../../shared/data/mock-business'
import {
  MOCK_CATALOG_PARTS,
  MOCK_VEHICLES,
  isPromotionActive,
  normalizeCode,
  type CatalogVehicleSpec,
} from '../../shared/data/mock-catalog'
import type { SavedVehicle } from '../../shared/types/domain'
import { formatDateVe, formatVes } from '../../shared/utils/formatters'
import {
  CatalogSortDropdown,
  type CatalogSortOption,
} from '../components/catalog-sort-dropdown'
import { PartCard } from '../components/part-card'
import { useClientSession } from '../context/use-client-session'

type SearchTab = 'vehicle' | 'code'

const CATEGORIES = [
  'Todas',
  'Frenos',
  'Filtración',
  'Encendido',
  'Transmisión',
  'Motor',
  'Suspensión',
] as const

/**
 * Catálogo público de repuestos de Karsys con diseño editorial moderno en armonía
 * con la página de inicio (UI-WEB-001, UT-WEB-003, IT-SE-001/002, IT-SC-003).
 */
export function CatalogPage() {
  const { savedVehicles, addToCart } = useClientSession()
  const [searchParams, setSearchParams] = useSearchParams()

  const categoryParam = searchParams.get('categoria')
  const selectedCategory: string =
    categoryParam &&
    (CATEGORIES as readonly string[]).includes(categoryParam)
      ? categoryParam
      : 'Todas'

  const setSelectedCategory = (category: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (category === 'Todas') {
          next.delete('categoria')
        } else {
          next.set('categoria', category)
        }
        return next
      },
      { replace: true },
    )
  }

  const [activeTab, setActiveTab] = useState<SearchTab>('vehicle')
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false)
  const [sortBy, setSortBy] = useState<CatalogSortOption>('featured')

  // Estado búsqueda por código o texto
  const [codeInput, setCodeInput] = useState<string>('')
  const [appliedCodeQuery, setAppliedCodeQuery] = useState<string>('')

  // Estado búsqueda por vehículo + variable técnica determinante (RN-01)
  const [selectedBrand, setSelectedBrand] = useState<string>('')
  const [selectedModel, setSelectedModel] = useState<string>('')
  const [selectedYear, setSelectedYear] = useState<string>('')
  const [selectedVariant, setSelectedVariant] = useState<string>('')

  // Filtro de vehículo confirmado (solo se actualiza cuando la consulta es válida)
  const [appliedVehicleFilter, setAppliedVehicleFilter] = useState<{
    vehicleId: string
    variant?: string
    label: string
  } | null>(null)

  const brands = useMemo(
    () => Array.from(new Set(MOCK_VEHICLES.map((v) => v.brand))),
    [],
  )

  const models = useMemo(
    () =>
      Array.from(
        new Set(
          MOCK_VEHICLES.filter((v) => v.brand === selectedBrand).map(
            (v) => v.model,
          ),
        ),
      ),
    [selectedBrand],
  )

  const years = useMemo(
    () =>
      MOCK_VEHICLES.filter(
        (v) => v.brand === selectedBrand && v.model === selectedModel,
      ).map((v) => String(v.year)),
    [selectedBrand, selectedModel],
  )

  const matchedVehicle: CatalogVehicleSpec | undefined = useMemo(
    () =>
      MOCK_VEHICLES.find(
        (v) =>
          v.brand === selectedBrand &&
          v.model === selectedModel &&
          String(v.year) === selectedYear,
      ),
    [selectedBrand, selectedModel, selectedYear],
  )

  const requiresDeterminantVariable =
    matchedVehicle !== undefined && matchedVehicle.variants.length > 1

  const canSubmitVehicleQuery =
    matchedVehicle !== undefined &&
    (!requiresDeterminantVariable || selectedVariant.trim().length > 0)

  const activePromotions = useMemo(
    () => MOCK_CATALOG_PARTS.filter((part) => isPromotionActive(part)),
    [],
  )

  const handleBrandChange = (brand: string) => {
    setSelectedBrand(brand)
    setSelectedModel('')
    setSelectedYear('')
    setSelectedVariant('')
    setAppliedVehicleFilter(null)
  }

  const handleModelChange = (model: string) => {
    setSelectedModel(model)
    setSelectedYear('')
    setSelectedVariant('')
    setAppliedVehicleFilter(null)
  }

  const handleYearChange = (year: string) => {
    setSelectedYear(year)
    setSelectedVariant('')
    setAppliedVehicleFilter(null)
  }

  const handleVehicleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!matchedVehicle || !canSubmitVehicleQuery) {
      return
    }
    const effectiveVariant = requiresDeterminantVariable
      ? selectedVariant
      : matchedVehicle.variants[0]

    setAppliedVehicleFilter({
      vehicleId: matchedVehicle.id,
      variant: effectiveVariant,
      label: `${matchedVehicle.brand} ${matchedVehicle.model} ${matchedVehicle.year}${
        effectiveVariant ? ` · ${effectiveVariant}` : ''
      }`,
    })
  }

  const handleCodeSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAppliedCodeQuery(codeInput.trim())
  }

  const handleApplySavedVehicle = (saved: SavedVehicle) => {
    const spec = MOCK_VEHICLES.find(
      (v) =>
        v.brand.toLowerCase() === saved.brand.toLowerCase() &&
        v.model.toLowerCase() === saved.model.toLowerCase() &&
        v.year === saved.year,
    )
    setActiveTab('vehicle')
    setSelectedBrand(saved.brand)
    setSelectedModel(saved.model)
    setSelectedYear(String(saved.year))
    setSelectedVariant(saved.engine)
    if (spec) {
      setAppliedVehicleFilter({
        vehicleId: spec.id,
        variant: saved.engine,
        label: `${saved.alias} (${saved.brand} ${saved.model} ${saved.year} · ${saved.engine})`,
      })
    }
  }

  const handleResetFilters = () => {
    setCodeInput('')
    setAppliedCodeQuery('')
    setSelectedBrand('')
    setSelectedModel('')
    setSelectedYear('')
    setSelectedVariant('')
    setAppliedVehicleFilter(null)
    setSelectedCategory('Todas')
    setOnlyAvailable(false)
    setSortBy('featured')
  }

  // Subconjunto base tras búsqueda por vehículo o código (para contar cada categoría)
  const baseMatchedParts = useMemo(() => {
    return MOCK_CATALOG_PARTS.filter((part) => {
      if (activeTab === 'vehicle' && appliedVehicleFilter) {
        return part.compatibleVehicles.some(
          (compat) =>
            compat.vehicleId === appliedVehicleFilter.vehicleId &&
            (!appliedVehicleFilter.variant ||
              compat.variant === appliedVehicleFilter.variant),
        )
      }

      if (activeTab === 'code' && appliedCodeQuery.length > 0) {
        const queryNorm = normalizeCode(appliedCodeQuery)
        const queryLower = appliedCodeQuery.toLowerCase()
        const matchesCode =
          normalizeCode(part.code).includes(queryNorm) ||
          part.alternateCodes.some((alt) =>
            normalizeCode(alt).includes(queryNorm),
          )
        const matchesText =
          part.name.toLowerCase().includes(queryLower) ||
          part.brand.toLowerCase().includes(queryLower) ||
          part.category.toLowerCase().includes(queryLower)

        return matchesCode || matchesText
      }

      return true
    })
  }, [activeTab, appliedVehicleFilter, appliedCodeQuery])

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Todas: baseMatchedParts.length }
    for (const part of baseMatchedParts) {
      counts[part.category] = (counts[part.category] ?? 0) + 1
    }
    return counts
  }, [baseMatchedParts])

  const filteredParts = useMemo(() => {
    const list = baseMatchedParts.filter((part) => {
      if (selectedCategory !== 'Todas' && part.category !== selectedCategory) {
        return false
      }
      if (onlyAvailable && part.availability === 'AGOTADO') {
        return false
      }
      return true
    })

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => {
        const pa = a.priceUsd !== null ? Number(a.priceUsd) : Number.MAX_VALUE
        const pb = b.priceUsd !== null ? Number(b.priceUsd) : Number.MAX_VALUE
        return pa - pb
      })
    }

    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => {
        const pa = a.priceUsd !== null ? Number(a.priceUsd) : -1
        const pb = b.priceUsd !== null ? Number(b.priceUsd) : -1
        return pb - pa
      })
    }

    if (sortBy === 'name_asc') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'))
    }

    return list
  }, [baseMatchedParts, selectedCategory, onlyAvailable, sortBy])

  return (
    <div className="w-full bg-brand-white text-brand-black">
      {/* 1. Cabecera editorial compacta de alto impacto en armonía con el Inicio */}
      <section className="relative w-full overflow-hidden bg-brand-black text-brand-white">
        <img
          src={karsysHeroImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(105deg, rgb(var(--brand-black-rgb) / 0.94) 0%, rgb(var(--brand-black-rgb) / 0.78) 55%, rgb(var(--brand-secondary-rgb) / 0.45) 100%)',
          }}
        />

        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col justify-between gap-6 px-4 pb-20 pt-10 sm:flex-row sm:items-end sm:pb-24 sm:pt-12">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-brand-white/25 px-3 py-1 text-[11px] font-semibold text-brand-white">
              <span
                className="h-2 w-2 rounded-full bg-brand-secondary"
                aria-hidden="true"
              />
              <span>
                Tasa {CURRENT_BCV_RATE.source}:{' '}
                {formatVes(CURRENT_BCV_RATE.rateVesPerUsd)} / USD ·{' '}
                {formatDateVe(CURRENT_BCV_RATE.effectiveDate)}
              </span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-brand-white sm:text-4xl">
              Catálogo de repuestos
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-brand-white">
              Compatibilidad verificada por vehículo, variable técnica
              determinante y precios actualizados en USD y bolívares.
            </p>
          </div>

          <Link
            to="/asistente"
            className="inline-flex -skew-x-12 items-center justify-center self-start rounded-md bg-brand-secondary px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-md transition-opacity hover:opacity-90 sm:self-auto"
          >
            <span className="inline-flex skew-x-12 items-center gap-2">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Preguntar al Asistente IA
            </span>
          </Link>
        </div>
      </section>

      {/* 2. Barra flotante unificada de búsqueda (solapa la cabecera editorial) */}
      <div className="relative z-20 mx-auto -mt-12 w-full max-w-7xl px-4">
        <section className="rounded-3xl border border-brand-silver/35 bg-brand-white p-5 shadow-xl sm:p-6">
          <div className="mb-5 flex flex-col justify-between gap-3 border-b border-brand-silver/25 pb-4 sm:flex-row sm:items-center">
            <div
              role="tablist"
              aria-label="Modo de búsqueda"
              className="inline-flex flex-wrap gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'vehicle'}
                onClick={() => setActiveTab('vehicle')}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                  activeTab === 'vehicle'
                    ? 'bg-brand-primary text-brand-white shadow-sm'
                    : 'text-brand-black hover:text-brand-primary'
                }`}
                style={
                  activeTab === 'vehicle'
                    ? undefined
                    : {
                        backgroundColor: 'rgb(var(--brand-silver-rgb) / 0.16)',
                      }
                }
              >
                <Car className="h-3.5 w-3.5" aria-hidden="true" />
                Buscar por vehículo
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'code'}
                onClick={() => setActiveTab('code')}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                  activeTab === 'code'
                    ? 'bg-brand-primary text-brand-white shadow-sm'
                    : 'text-brand-black hover:text-brand-primary'
                }`}
                style={
                  activeTab === 'code'
                    ? undefined
                    : {
                        backgroundColor: 'rgb(var(--brand-silver-rgb) / 0.16)',
                      }
                }
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                Buscar por código o nombre
              </button>
            </div>

            {/* Filtro rápido de vehículos guardados (UI-WEB-009) */}
            {savedVehicles.length > 0 ? (
              <div
                aria-label="Mis vehículos guardados"
                className="flex flex-wrap items-center gap-2"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-silver">
                  Mis vehículos:
                </span>
                {savedVehicles.map((vehicle) => (
                  <button
                    key={vehicle.publicId}
                    type="button"
                    onClick={() => handleApplySavedVehicle(vehicle)}
                    className="rounded-full border border-brand-primary px-3 py-1 text-[11px] font-bold text-brand-primary transition-colors hover:bg-brand-primary hover:text-brand-white"
                  >
                    {vehicle.alias} ({vehicle.brand} {vehicle.model}{' '}
                    {vehicle.year} · {vehicle.engine})
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {activeTab === 'vehicle' ? (
            <form onSubmit={handleVehicleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-12 lg:items-end">
                <div className="lg:col-span-3">
                  <label
                    htmlFor="vehicle-brand"
                    className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-brand-black/75"
                  >
                    Marca
                  </label>
                  <select
                    id="vehicle-brand"
                    value={selectedBrand}
                    onChange={(e) => handleBrandChange(e.target.value)}
                    className="w-full rounded-xl border border-brand-silver/50 bg-brand-white px-3.5 py-2.5 text-sm font-medium text-brand-black focus:border-brand-primary focus:outline-none"
                  >
                    <option value="">Selecciona marca</option>
                    {brands.map((brand) => (
                      <option key={brand} value={brand}>
                        {brand}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-3">
                  <label
                    htmlFor="vehicle-model"
                    className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-brand-black/75"
                  >
                    Modelo
                  </label>
                  <select
                    id="vehicle-model"
                    value={selectedModel}
                    disabled={!selectedBrand}
                    onChange={(e) => handleModelChange(e.target.value)}
                    className="w-full rounded-xl border border-brand-silver/50 bg-brand-white px-3.5 py-2.5 text-sm font-medium text-brand-black focus:border-brand-primary focus:outline-none disabled:opacity-50"
                  >
                    <option value="">Selecciona modelo</option>
                    {models.map((model) => (
                      <option key={model} value={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <label
                    htmlFor="vehicle-year"
                    className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-brand-black/75"
                  >
                    Año
                  </label>
                  <select
                    id="vehicle-year"
                    value={selectedYear}
                    disabled={!selectedModel}
                    onChange={(e) => handleYearChange(e.target.value)}
                    className="w-full rounded-xl border border-brand-silver/50 bg-brand-white px-3.5 py-2.5 text-sm font-medium text-brand-black focus:border-brand-primary focus:outline-none disabled:opacity-50"
                  >
                    <option value="">Selecciona año</option>
                    {years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col items-start gap-2 pl-1 lg:col-span-4 lg:items-end">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-brand-silver transition-colors hover:text-brand-primary"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Limpiar
                  </button>
                  <button
                    type="submit"
                    disabled={!canSubmitVehicleQuery}
                    className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span className="inline-flex skew-x-12 items-center gap-1.5">
                      <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      Consultar repuestos compatibles
                    </span>
                  </button>
                </div>
              </div>

              {/* Selector obligatorio de variable técnica determinante (RN-01, UT-WEB-003) */}
              {requiresDeterminantVariable && matchedVehicle ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-brand-primary/35 p-4"
                  style={{
                    backgroundColor: 'rgb(var(--brand-primary-rgb) / 0.06)',
                  }}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                          Variable técnica determinante obligatoria
                        </p>
                        <p className="mt-0.5 text-xs text-brand-black/80">
                          Este vehículo admite múltiples variantes. Selecciona{' '}
                          <strong>
                            {matchedVehicle.determinantVariableName ??
                              'variante'}
                          </strong>{' '}
                          para confirmar compatibilidad exacta.
                        </p>
                      </div>
                    </div>

                    <div className="w-full sm:w-56">
                      <label
                        htmlFor="determinant-variable"
                        className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-brand-black"
                      >
                        {matchedVehicle.determinantVariableName ?? 'Variante'}{' '}
                        *
                      </label>
                      <select
                        id="determinant-variable"
                        aria-required="true"
                        value={selectedVariant}
                        onChange={(e) => {
                          setSelectedVariant(e.target.value)
                          setAppliedVehicleFilter(null)
                        }}
                        className="w-full rounded-xl border border-brand-primary bg-brand-white px-3 py-2 text-sm font-semibold text-brand-black focus:outline-none"
                      >
                        <option value="">
                          Selecciona{' '}
                          {(
                            matchedVehicle.determinantVariableName ?? 'variante'
                          ).toLowerCase()}
                        </option>
                        {matchedVehicle.variants.map((variant) => (
                          <option key={variant} value={variant}>
                            {variant}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ) : null}
            </form>
          ) : (
            <form
              onSubmit={handleCodeSubmit}
              className="flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <div className="flex-1">
                <label htmlFor="code-search" className="sr-only">
                  Buscar por código original, alterno o nombre
                </label>
                <input
                  id="code-search"
                  type="search"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Ej. TY-PF-1601, 04465-02220, filtro de aceite..."
                  className="w-full rounded-xl border border-brand-silver/50 bg-brand-white px-4 py-2.5 text-sm text-brand-black placeholder:text-brand-silver focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2.5 pl-1">
                <button
                  type="submit"
                  className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm hover:bg-brand-primary-hover"
                >
                  <span className="inline-flex skew-x-12 items-center gap-1.5">
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    Buscar
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-brand-silver/50 px-3.5 py-2.5 text-xs font-semibold text-brand-black hover:border-brand-primary hover:text-brand-primary"
                >
                  Limpiar
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* 3. Contenido principal: promociones compactas, categorías y grilla moderna */}
      <div className="mx-auto w-full max-w-7xl space-y-7 px-4 pb-28 pt-9 sm:pb-40">
        {/* Tira minimalista de promociones vigentes (IT-SC-003) */}
        {activePromotions.length > 0 ? (
          <section
            aria-label="Promociones vigentes"
            className="flex flex-col justify-between gap-3 rounded-2xl border border-brand-silver/30 px-4 py-3 sm:flex-row sm:items-center"
            style={{
              backgroundColor: 'rgb(var(--brand-silver-rgb) / 0.12)',
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-primary">
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                Promociones vigentes ({activePromotions.length}):
              </span>
              {activePromotions.map((promo) => (
                <button
                  key={promo.publicId}
                  type="button"
                  onClick={() => setSelectedCategory(promo.category)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-brand-silver/40 bg-brand-white px-3 py-1 text-xs font-medium text-brand-black transition-colors hover:border-brand-primary"
                >
                  <strong className="text-brand-primary">
                    -{promo.promotionDiscountPercent}%
                  </strong>
                  <span>{promo.name}</span>
                  <span className="text-brand-silver">({promo.code})</span>
                </button>
              ))}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 text-brand-black/70">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                {BUSINESS_CONTACT.phoneDisplay}
              </span>
              <a
                href={buildWhatsAppUrl(
                  'Hola Karsys, quiero consultar sobre las promociones vigentes en el catálogo.',
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-brand-secondary hover:underline"
              >
                Consultar por WhatsApp
              </a>
            </div>
          </section>
        ) : null}

        {/* Barra minimalista de una sola línea: pestañas de categoría + orden */}
        <div
          aria-label="Filtros de categoría y orden"
          className="flex flex-col justify-between gap-4 border-b border-brand-silver/30 pb-0 lg:flex-row lg:items-end"
        >
          <div className="-mb-px flex flex-wrap items-center gap-5">
            {CATEGORIES.map((category) => {
              const count = categoryCounts[category] ?? 0
              const isSelected = selectedCategory === category
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`inline-flex items-baseline gap-1.5 border-b-2 pb-3 text-sm font-bold transition-colors ${
                    isSelected
                      ? 'border-brand-primary text-brand-primary'
                      : 'border-transparent text-brand-black/65 hover:text-brand-black'
                  }`}
                >
                  <span>{category}</span>
                  <span className="text-[11px] font-medium text-brand-silver">
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pb-3">
            <button
              type="button"
              aria-pressed={onlyAvailable}
              onClick={() => setOnlyAvailable((prev) => !prev)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                onlyAvailable
                  ? 'bg-brand-secondary text-brand-white'
                  : 'border border-brand-silver/50 text-brand-black/75 hover:border-brand-secondary hover:text-brand-secondary'
              }`}
            >
              Solo disponibles
            </button>

            <CatalogSortDropdown value={sortBy} onChange={setSortBy} />
          </div>
        </div>

        {/* Estado de filtro aplicado */}
        {appliedVehicleFilter ? (
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-secondary/30 px-4 py-3 text-xs text-brand-secondary"
            style={{
              backgroundColor: 'rgb(var(--brand-secondary-rgb) / 0.08)',
            }}
          >
            <span>
              Mostrando repuestos compatibles para:{' '}
              <strong>{appliedVehicleFilter.label}</strong>
            </span>
            <button
              type="button"
              onClick={() => setAppliedVehicleFilter(null)}
              className="font-bold underline"
            >
              Quitar filtro
            </button>
          </div>
        ) : null}

        {/* Si falta elegir variante determinante en vehículo seleccionado, no confirmar candidatos */}
        {activeTab === 'vehicle' &&
        requiresDeterminantVariable &&
        !appliedVehicleFilter ? (
          <div className="rounded-3xl border border-dashed border-brand-silver/60 p-10 text-center">
            <p className="text-sm font-semibold text-brand-black">
              Selecciona{' '}
              {(
                matchedVehicle?.determinantVariableName ?? 'la variante técnica'
              ).toLowerCase()}{' '}
              y pulsa «Consultar repuestos compatibles» para ver resultados
              confirmados.
            </p>
          </div>
        ) : filteredParts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-brand-silver/60 p-10 text-center">
            <p className="text-sm font-semibold text-brand-black">
              No encontramos repuestos que coincidan con tu búsqueda.
            </p>
            <p className="mt-1 text-xs text-brand-silver">
              Verifica el código ingresado o intenta consultando al Asistente
              IA.
            </p>
          </div>
        ) : (
          <section
            aria-label="Resultados del catálogo"
            className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
          >
            {filteredParts.map((part) => (
              <PartCard
                key={part.publicId}
                part={part}
                onAddToCart={(selected) => addToCart(selected, 1)}
              />
            ))}
          </section>
        )}
      </div>
    </div>
  )
}
