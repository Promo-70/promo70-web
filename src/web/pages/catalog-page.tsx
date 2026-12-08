import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  Car,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react'
import karsysHeroImg from '../../assets/karsys-hero.jpg'
import {
  fetchCatalogProducts,
  fetchProductCategories,
  fetchVehicleBrands,
  fetchVehicleModels,
  fetchVehicleYears,
  mapCatalogProductToCatalogPart,
  mapPublicProductToCatalogPart,
  searchPartsByCode,
  searchPartsByVehicle,
  type ApiCatalogPart,
  type GqlVariantRequired,
} from '../../shared/api/stock-api'
import { ErrorBanner } from '../../shared/components/error-banner'
import { CURRENT_BCV_RATE } from '../../shared/data/mock-business'
import type { SavedVehicle } from '../../shared/types/domain'
import { formatDateVe, formatVes } from '../../shared/utils/formatters'
import {
  CatalogSortDropdown,
  type CatalogSortOption,
} from '../components/catalog-sort-dropdown'
import { PartCard } from '../components/part-card'
import { useClientSession } from '../context/use-client-session'

type SearchTab = 'vehicle' | 'code'

const ITEMS_PER_PAGE = 12

interface AppliedVehicleFilter {
  brandId: string
  modelId: string
  year: number
  carId?: string
  determinantValue?: string
  determinantVariableName?: string
  label: string
}

/**
 * Catálogo público de repuestos de Karsys conectado a GraphQL (módulos Stock y Catalog).
 * Cumple RN-01 (desempate por variante/variable determinante), RN-02 (fuentes citadas)
 * y RN-19 (solo campos públicos autorizados).
 */
export function CatalogPage() {
  const { savedVehicles, addToCart } = useClientSession()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const categoryParam = searchParams.get('categoria')

  const [activeTab, setActiveTab] = useState<SearchTab>('vehicle')
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false)
  const [sortBy, setSortBy] = useState<CatalogSortOption>('featured')
  const [currentPage, setCurrentPage] = useState<number>(1)
  const resultsTopRef = useRef<HTMLDivElement | null>(null)

  // Estado búsqueda por código o nombre
  const [codeInput, setCodeInput] = useState<string>('')
  const [appliedCodeQuery, setAppliedCodeQuery] = useState<string>('')

  // Estado búsqueda por vehículo + variantes dinámicas desde GraphQL (RN-01)
  const [selectedBrandId, setSelectedBrandId] = useState<string>('')
  const [selectedModelId, setSelectedModelId] = useState<string>('')
  const [selectedYear, setSelectedYear] = useState<string>('')
  const [selectedCarId, setSelectedCarId] = useState<string>('')
  const [selectedCarLabel, setSelectedCarLabel] = useState<string>('')
  const [selectedDeterminantValue, setSelectedDeterminantValue] =
    useState<string>('')
  const [selectedDeterminantLabel, setSelectedDeterminantLabel] =
    useState<string>('')

  const [appliedVehicleFilter, setAppliedVehicleFilter] =
    useState<AppliedVehicleFilter | null>(null)

  // 1. Categorías activas del catálogo
  const categoriesQuery = useQuery({
    queryKey: ['catalog', 'categories'],
    queryFn: ({ signal }) => fetchProductCategories(signal),
    staleTime: 5 * 60_000,
  })

  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  )

  const selectedCategoryObj = useMemo(() => {
    if (!categoryParam) return undefined
    const target = categoryParam.trim().toLowerCase()
    return categories.find(
      (cat) =>
        cat.name.toLowerCase() === target || cat.slug.toLowerCase() === target,
    )
  }, [categories, categoryParam])

  const selectedCategoryName = selectedCategoryObj?.name ?? 'Todas'
  const selectedCategoryId = selectedCategoryObj?.id

  const setSelectedCategory = (categoryName: string) => {
    setSelectedDeterminantValue('')
    setSelectedDeterminantLabel('')
    setCurrentPage(1)
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (categoryName === 'Todas') {
          next.delete('categoria')
        } else {
          next.set('categoria', categoryName)
        }
        return next
      },
      { replace: true },
    )
  }

  // 2. Selectores encadenados de vehículo (Stock: vehicleBrands -> vehicleModels -> vehicleYears)
  const brandsQuery = useQuery({
    queryKey: ['stock', 'vehicleBrands'],
    queryFn: ({ signal }) => fetchVehicleBrands(signal),
    staleTime: 5 * 60_000,
  })

  const modelsQuery = useQuery({
    queryKey: ['stock', 'vehicleModels', selectedBrandId],
    queryFn: ({ signal }) => fetchVehicleModels(selectedBrandId, signal),
    enabled: selectedBrandId.length > 0,
    staleTime: 5 * 60_000,
  })

  const yearsQuery = useQuery({
    queryKey: ['stock', 'vehicleYears', selectedModelId],
    queryFn: ({ signal }) => fetchVehicleYears(selectedModelId, signal),
    enabled: selectedModelId.length > 0,
    staleTime: 5 * 60_000,
  })

  const brands = useMemo(() => brandsQuery.data ?? [], [brandsQuery.data])
  const models = useMemo(() => modelsQuery.data ?? [], [modelsQuery.data])
  const years = useMemo(() => yearsQuery.data ?? [], [yearsQuery.data])

  const parsedSelectedYear = selectedYear ? Number(selectedYear) : null
  const hasVehicleBaseSelection =
    selectedBrandId.length > 0 &&
    selectedModelId.length > 0 &&
    parsedSelectedYear !== null &&
    Number.isFinite(parsedSelectedYear)

  // 3. Sondeo / consulta de compatibilidad por vehículo (Stock: searchByVehicle)
  const vehicleSearchQuery = useQuery({
    queryKey: [
      'stock',
      'searchByVehicle',
      selectedBrandId,
      selectedModelId,
      parsedSelectedYear,
      selectedCarId,
      selectedCategoryId ?? '',
      selectedDeterminantValue,
    ],
    queryFn: ({ signal }) =>
      searchPartsByVehicle(
        {
          brandId: selectedBrandId,
          modelId: selectedModelId,
          year: parsedSelectedYear as number,
          ...(selectedCarId ? { carId: selectedCarId } : {}),
          ...(selectedCategoryId ? { categoryId: selectedCategoryId } : {}),
          ...(selectedDeterminantValue
            ? { determinantValue: selectedDeterminantValue }
            : {}),
        },
        signal,
      ),
    enabled: hasVehicleBaseSelection,
  })

  const requiredVariant: GqlVariantRequired | null =
    vehicleSearchQuery.data?.__typename === 'VariantRequired'
      ? vehicleSearchQuery.data
      : null

  const vehicleSearchResult =
    vehicleSearchQuery.data?.__typename === 'ProductSearchResult'
      ? vehicleSearchQuery.data
      : null

  const canSubmitVehicleQuery =
    hasVehicleBaseSelection &&
    !vehicleSearchQuery.isFetching &&
    requiredVariant === null &&
    vehicleSearchResult !== null

  // 4. Búsqueda por código OEM/alterno (Stock: searchByCode) con respaldo por nombre (Catalog: products)
  const isCodeSearchActive = activeTab === 'code' && appliedCodeQuery.length > 0

  const codeSearchQuery = useQuery({
    queryKey: [
      'stock',
      'searchByCodeOrText',
      appliedCodeQuery,
      selectedCategoryId ?? '',
    ],
    queryFn: async ({ signal }) => {
      const stockResult = await searchPartsByCode(appliedCodeQuery, signal)
      if (stockResult.total > 0) {
        return {
          items: stockResult.items.map((item) =>
            mapPublicProductToCatalogPart(item),
          ),
          emptyMessage: null as string | null,
        }
      }

      const textMatches = await fetchCatalogProducts(
        {
          search: appliedCodeQuery,
          categoryId: selectedCategoryId,
          take: 50,
        },
        signal,
      )
      if (textMatches.length > 0) {
        return {
          items: textMatches.map(mapCatalogProductToCatalogPart),
          emptyMessage: null as string | null,
        }
      }

      return {
        items: [] as ApiCatalogPart[],
        emptyMessage:
          stockResult.emptyMessage?.text ??
          'No encontramos repuestos que coincidan con tu búsqueda.',
      }
    },
    enabled: isCodeSearchActive,
  })

  // 5. Listado general del catálogo (Catalog: products) cuando no hay búsqueda específica aplicada
  const isVehicleFilterActive =
    activeTab === 'vehicle' && appliedVehicleFilter !== null
  const isBrowseMode = !isVehicleFilterActive && !isCodeSearchActive

  const catalogProductsQuery = useQuery({
    queryKey: ['catalog', 'products', 'all'],
    queryFn: async ({ signal }) => {
      const products = await fetchCatalogProducts({ take: 100 }, signal)
      return products.map(mapCatalogProductToCatalogPart)
    },
    enabled: isBrowseMode,
  })

  const handleBrandChange = (brandId: string) => {
    setSelectedBrandId(brandId)
    setSelectedModelId('')
    setSelectedYear('')
    setSelectedCarId('')
    setSelectedCarLabel('')
    setSelectedDeterminantValue('')
    setSelectedDeterminantLabel('')
    setAppliedVehicleFilter(null)
  }

  const handleModelChange = (modelId: string) => {
    setSelectedModelId(modelId)
    setSelectedYear('')
    setSelectedCarId('')
    setSelectedCarLabel('')
    setSelectedDeterminantValue('')
    setSelectedDeterminantLabel('')
    setAppliedVehicleFilter(null)
  }

  const handleYearChange = (year: string) => {
    setSelectedYear(year)
    setSelectedCarId('')
    setSelectedCarLabel('')
    setSelectedDeterminantValue('')
    setSelectedDeterminantLabel('')
    setAppliedVehicleFilter(null)
  }

  const handleVariantSelection = (value: string) => {
    if (!requiredVariant) return
    const matchedOption = requiredVariant.options.find(
      (opt) => opt.value === value,
    )
    if (requiredVariant.field === 'carId') {
      setSelectedCarId(value)
      setSelectedCarLabel(matchedOption?.label ?? '')
      setSelectedDeterminantValue('')
      setSelectedDeterminantLabel('')
    } else {
      setSelectedDeterminantValue(value)
      setSelectedDeterminantLabel(
        matchedOption
          ? `${requiredVariant.variable}: ${matchedOption.label}`
          : '',
      )
    }
    setAppliedVehicleFilter(null)
  }

  const handleVehicleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSubmitVehicleQuery || parsedSelectedYear === null) {
      return
    }
    const brandName =
      brands.find((b) => b.id === selectedBrandId)?.name ?? selectedBrandId
    const modelName =
      models.find((m) => m.id === selectedModelId)?.name ?? selectedModelId

    const parts = [`${brandName} ${modelName} ${parsedSelectedYear}`]
    if (selectedCarLabel) parts.push(selectedCarLabel)
    if (selectedDeterminantLabel) parts.push(selectedDeterminantLabel)

    setAppliedVehicleFilter({
      brandId: selectedBrandId,
      modelId: selectedModelId,
      year: parsedSelectedYear,
      carId: selectedCarId || undefined,
      determinantValue: selectedDeterminantValue || undefined,
      determinantVariableName:
        selectedCategoryObj?.determinantVariableName ?? undefined,
      label: parts.join(' · '),
    })
    setCurrentPage(1)
  }

  const handleCodeSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAppliedCodeQuery(codeInput.trim())
    setCurrentPage(1)
  }

  const handleApplySavedVehicle = async (saved: SavedVehicle) => {
    setActiveTab('vehicle')
    setSelectedCarId('')
    setSelectedCarLabel('')
    setSelectedDeterminantValue('')
    setSelectedDeterminantLabel('')
    setAppliedVehicleFilter(null)

    const availableBrands =
      brands.length > 0
        ? brands
        : await queryClient.fetchQuery({
            queryKey: ['stock', 'vehicleBrands'],
            queryFn: ({ signal }) => fetchVehicleBrands(signal),
          })

    const matchedBrand = availableBrands.find(
      (b) => b.name.toLowerCase() === saved.brand.toLowerCase(),
    )
    if (!matchedBrand) {
      setSelectedBrandId('')
      setSelectedModelId('')
      setSelectedYear('')
      return
    }
    setSelectedBrandId(matchedBrand.id)

    const availableModels = await queryClient.fetchQuery({
      queryKey: ['stock', 'vehicleModels', matchedBrand.id],
      queryFn: ({ signal }) => fetchVehicleModels(matchedBrand.id, signal),
    })
    const matchedModel = availableModels.find(
      (m) => m.name.toLowerCase() === saved.model.toLowerCase(),
    )
    if (!matchedModel) {
      setSelectedModelId('')
      setSelectedYear('')
      return
    }
    setSelectedModelId(matchedModel.id)

    const availableYears = await queryClient.fetchQuery({
      queryKey: ['stock', 'vehicleYears', matchedModel.id],
      queryFn: ({ signal }) => fetchVehicleYears(matchedModel.id, signal),
    })
    setSelectedYear(
      availableYears.includes(saved.year) ? String(saved.year) : '',
    )
  }

  const handleResetFilters = () => {
    setCodeInput('')
    setAppliedCodeQuery('')
    setSelectedBrandId('')
    setSelectedModelId('')
    setSelectedYear('')
    setSelectedCarId('')
    setSelectedCarLabel('')
    setSelectedDeterminantValue('')
    setSelectedDeterminantLabel('')
    setAppliedVehicleFilter(null)
    setSelectedCategory('Todas')
    setOnlyAvailable(false)
    setSortBy('featured')
    setCurrentPage(1)
  }

  // Conjunto de repuestos activos según el modo (vehículo, código/texto o catálogo general)
  const activeParts: ApiCatalogPart[] = useMemo(() => {
    if (isVehicleFilterActive && vehicleSearchResult) {
      return vehicleSearchResult.items.map((item) =>
        mapPublicProductToCatalogPart(
          item,
          appliedVehicleFilter?.determinantVariableName,
        ),
      )
    }
    if (isCodeSearchActive && codeSearchQuery.data) {
      return codeSearchQuery.data.items
    }
    if (isBrowseMode && catalogProductsQuery.data) {
      return catalogProductsQuery.data
    }
    return []
  }, [
    isVehicleFilterActive,
    vehicleSearchResult,
    appliedVehicleFilter,
    isCodeSearchActive,
    codeSearchQuery.data,
    isBrowseMode,
    catalogProductsQuery.data,
  ])

  const filteredParts = useMemo(() => {
    const selectedSlug = selectedCategoryObj?.slug.toLowerCase()
    const list = activeParts.filter((part) => {
      if (selectedCategoryObj && selectedSlug) {
        const partSlug = part.categorySlug?.toLowerCase()
        const matchesBySlug =
          partSlug !== undefined &&
          (partSlug === selectedSlug || partSlug.startsWith(`${selectedSlug}/`))
        const matchesByName =
          part.category.toLowerCase() === selectedCategoryName.toLowerCase()
        if (!matchesBySlug && !matchesByName) {
          return false
        }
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
  }, [
    activeParts,
    selectedCategoryObj,
    selectedCategoryName,
    onlyAvailable,
    sortBy,
  ])

  const totalPages = Math.max(1, Math.ceil(filteredParts.length / ITEMS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedParts = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return filteredParts.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredParts, safePage])

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages))
    setCurrentPage(clamped)
    resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const activeQueryLoading = isVehicleFilterActive
    ? vehicleSearchQuery.isFetching
    : isCodeSearchActive
      ? codeSearchQuery.isFetching
      : catalogProductsQuery.isLoading

  const activeQueryError = isVehicleFilterActive
    ? vehicleSearchQuery.error
    : isCodeSearchActive
      ? codeSearchQuery.error
      : catalogProductsQuery.error

  const handleRetryActiveQuery = () => {
    if (isVehicleFilterActive) {
      void vehicleSearchQuery.refetch()
    } else if (isCodeSearchActive) {
      void codeSearchQuery.refetch()
    } else {
      void catalogProductsQuery.refetch()
    }
  }

  const emptyMessageText = isVehicleFilterActive
    ? vehicleSearchResult?.emptyMessage?.text ??
      'No encontramos repuestos compatibles para el vehículo seleccionado.'
    : isCodeSearchActive
      ? codeSearchQuery.data?.emptyMessage ??
        'No encontramos repuestos que coincidan con tu búsqueda.'
      : 'No hay repuestos disponibles en esta categoría en este momento.'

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

            {/* Filtro rápido de vehículos guardados en localStorage (UI-WEB-009) */}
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
                    value={selectedBrandId}
                    disabled={brandsQuery.isLoading}
                    onChange={(e) => handleBrandChange(e.target.value)}
                    className="w-full rounded-xl border border-brand-silver/50 bg-brand-white px-3.5 py-2.5 text-sm font-medium text-brand-black focus:border-brand-primary focus:outline-none disabled:opacity-50"
                  >
                    <option value="">
                      {brandsQuery.isLoading
                        ? 'Cargando marcas...'
                        : 'Selecciona marca'}
                    </option>
                    {brands.map((brand) => (
                      <option key={brand.id} value={brand.id}>
                        {brand.name}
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
                    value={selectedModelId}
                    disabled={!selectedBrandId || modelsQuery.isLoading}
                    onChange={(e) => handleModelChange(e.target.value)}
                    className="w-full rounded-xl border border-brand-silver/50 bg-brand-white px-3.5 py-2.5 text-sm font-medium text-brand-black focus:border-brand-primary focus:outline-none disabled:opacity-50"
                  >
                    <option value="">
                      {modelsQuery.isLoading
                        ? 'Cargando modelos...'
                        : 'Selecciona modelo'}
                    </option>
                    {models.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.name}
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
                    disabled={!selectedModelId || yearsQuery.isLoading}
                    onChange={(e) => handleYearChange(e.target.value)}
                    className="w-full rounded-xl border border-brand-silver/50 bg-brand-white px-3.5 py-2.5 text-sm font-medium text-brand-black focus:border-brand-primary focus:outline-none disabled:opacity-50"
                  >
                    <option value="">
                      {yearsQuery.isLoading
                        ? 'Cargando años...'
                        : 'Selecciona año'}
                    </option>
                    {years.map((year) => (
                      <option key={year} value={String(year)}>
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
                      {vehicleSearchQuery.isFetching ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Consultar repuestos compatibles
                    </span>
                  </button>
                </div>
              </div>

              {/* Variantes ya elegidas cuando se encadenan pasos (ej. Motorización -> Variable técnica) */}
              {selectedCarLabel || selectedDeterminantLabel ? (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {selectedCarLabel ? (
                    <span
                      className="inline-flex items-center gap-2 rounded-full px-3 py-1 font-semibold text-brand-primary"
                      style={{
                        backgroundColor: 'rgb(var(--brand-primary-rgb) / 0.1)',
                      }}
                    >
                      Motorización: {selectedCarLabel}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCarId('')
                          setSelectedCarLabel('')
                          setSelectedDeterminantValue('')
                          setSelectedDeterminantLabel('')
                          setAppliedVehicleFilter(null)
                        }}
                        className="font-bold underline"
                      >
                        Cambiar
                      </button>
                    </span>
                  ) : null}
                  {selectedDeterminantLabel ? (
                    <span
                      className="inline-flex items-center gap-2 rounded-full px-3 py-1 font-semibold text-brand-secondary"
                      style={{
                        backgroundColor:
                          'rgb(var(--brand-secondary-rgb) / 0.1)',
                      }}
                    >
                      {selectedDeterminantLabel}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDeterminantValue('')
                          setSelectedDeterminantLabel('')
                          setAppliedVehicleFilter(null)
                        }}
                        className="font-bold underline"
                      >
                        Cambiar
                      </button>
                    </span>
                  ) : null}
                </div>
              ) : null}

              {/* Selector obligatorio de variable técnica determinante (RN-01, VariantRequired) */}
              {requiredVariant ? (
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
                          {requiredVariant.kind === 'VEHICLE'
                            ? 'Este modelo admite múltiples variantes. Selecciona '
                            : 'Esta categoría requiere especificar '}
                          <strong>{requiredVariant.variable}</strong> para
                          confirmar compatibilidad exacta.
                        </p>
                      </div>
                    </div>

                    <div className="w-full sm:w-64">
                      <label
                        htmlFor="determinant-variable"
                        className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-brand-black"
                      >
                        {requiredVariant.variable} *
                      </label>
                      <select
                        id="determinant-variable"
                        aria-required="true"
                        value=""
                        onChange={(e) => handleVariantSelection(e.target.value)}
                        className="w-full rounded-xl border border-brand-primary bg-brand-white px-3 py-2 text-sm font-semibold text-brand-black focus:outline-none"
                      >
                        <option value="">
                          Selecciona {requiredVariant.variable.toLowerCase()}
                        </option>
                        {requiredVariant.options.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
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
                  placeholder="Ej. 04465-02220, GDB-3425, filtro de aceite..."
                  className="w-full rounded-xl border border-brand-silver/50 bg-brand-white px-4 py-2.5 text-sm text-brand-black placeholder:text-brand-silver focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2.5 pl-1">
                <button
                  type="submit"
                  className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm hover:bg-brand-primary-hover"
                >
                  <span className="inline-flex skew-x-12 items-center gap-1.5">
                    {codeSearchQuery.isFetching ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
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

      {/* 3. Contenido principal: categorías dinámicas desde Catalog + grilla de resultados */}
      <div
        ref={resultsTopRef}
        className="mx-auto w-full max-w-7xl scroll-mt-24 space-y-7 px-4 pb-28 pt-9 sm:pb-40"
      >
        {/* Barra minimalista de una sola línea: pestañas de categoría + orden */}
        <div
          aria-label="Filtros de categoría y orden"
          className="flex flex-col justify-between gap-4 border-b border-brand-silver/30 pb-0 lg:flex-row lg:items-end"
        >
          <div className="-mb-px flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setSelectedCategory('Todas')}
              className={`inline-flex items-baseline gap-1.5 border-b-2 pb-3 text-sm font-bold transition-colors ${
                selectedCategoryName === 'Todas'
                  ? 'border-brand-primary text-brand-primary'
                  : 'border-transparent text-brand-black/65 hover:text-brand-black'
              }`}
            >
              <span>Todas</span>
            </button>
            {categories.map((category) => {
              const isSelected = selectedCategoryName === category.name
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategory(category.name)}
                  className={`inline-flex items-baseline gap-1.5 border-b-2 pb-3 text-sm font-bold transition-colors ${
                    isSelected
                      ? 'border-brand-primary text-brand-primary'
                      : 'border-transparent text-brand-black/65 hover:text-brand-black'
                  }`}
                >
                  <span>{category.name}</span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pb-3">
            <button
              type="button"
              aria-pressed={onlyAvailable}
              onClick={() => {
                setOnlyAvailable((prev) => !prev)
                setCurrentPage(1)
              }}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                onlyAvailable
                  ? 'bg-brand-secondary text-brand-white'
                  : 'border border-brand-silver/50 text-brand-black/75 hover:border-brand-secondary hover:text-brand-secondary'
              }`}
            >
              Solo disponibles
            </button>

            <CatalogSortDropdown
              value={sortBy}
              onChange={(next) => {
                setSortBy(next)
                setCurrentPage(1)
              }}
            />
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

        {isCodeSearchActive ? (
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-secondary/30 px-4 py-3 text-xs text-brand-secondary"
            style={{
              backgroundColor: 'rgb(var(--brand-secondary-rgb) / 0.08)',
            }}
          >
            <span>
              Resultados para: <strong>{appliedCodeQuery}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setCodeInput('')
                setAppliedCodeQuery('')
              }}
              className="font-bold underline"
            >
              Ver todo el catálogo
            </button>
          </div>
        ) : null}

        {/* Estado homologado de error de red o GraphQL (PL-04) */}
        {activeQueryError ? (
          <ErrorBanner
            error={activeQueryError}
            variant="card"
            onRetry={handleRetryActiveQuery}
          />
        ) : activeTab === 'vehicle' &&
          requiredVariant !== null &&
          !appliedVehicleFilter ? (
          <div className="rounded-3xl border border-dashed border-brand-silver/60 p-10 text-center">
            <p className="text-sm font-semibold text-brand-black">
              Selecciona {requiredVariant.variable.toLowerCase()} y pulsa
              «Consultar repuestos compatibles» para ver resultados confirmados.
            </p>
          </div>
        ) : activeQueryLoading ? (
          <div
            aria-label="Cargando repuestos del catálogo"
            className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-80 animate-pulse rounded-3xl border border-brand-silver/30 bg-brand-silver/15"
              />
            ))}
          </div>
        ) : filteredParts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-brand-silver/60 p-10 text-center">
            <p className="text-sm font-semibold text-brand-black">
              {emptyMessageText}
            </p>
            <p className="mt-1 text-xs text-brand-silver">
              Verifica el código ingresado o intenta consultando al Asistente
              IA.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            <section
              aria-label="Resultados del catálogo"
              className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
            >
              {paginatedParts.map((part) => (
                <PartCard
                  key={part.publicId}
                  part={part}
                  onAddToCart={(selected) => addToCart(selected, 1)}
                />
              ))}
            </section>

            {totalPages > 1 ? (
              <nav
                aria-label="Paginación del catálogo"
                className="flex items-center justify-center border-t border-brand-silver/25 pt-7"
              >
                <div className="flex flex-wrap items-center justify-center gap-2.5 px-2">
                  <button
                    type="button"
                    disabled={safePage === 1}
                    onClick={() => handlePageChange(safePage - 1)}
                    className="inline-flex -skew-x-12 items-center justify-center rounded-md border border-brand-silver/50 bg-brand-white px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-brand-black shadow-sm transition-colors hover:border-brand-primary hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span className="inline-flex skew-x-12 items-center gap-1">
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Anterior
                    </span>
                  </button>

                  {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                    (pageNumber) => {
                      const isCurrent = pageNumber === safePage
                      return (
                        <button
                          key={pageNumber}
                          type="button"
                          aria-current={isCurrent ? 'page' : undefined}
                          onClick={() => handlePageChange(pageNumber)}
                          className={`inline-flex h-9 min-w-[38px] -skew-x-12 items-center justify-center rounded-md px-3 text-xs font-bold shadow-sm transition-colors ${
                            isCurrent
                              ? 'bg-brand-primary text-brand-white'
                              : 'border border-brand-silver/50 bg-brand-white text-brand-black hover:border-brand-primary hover:text-brand-primary'
                          }`}
                        >
                          <span className="skew-x-12">{pageNumber}</span>
                        </button>
                      )
                    },
                  )}

                  <button
                    type="button"
                    disabled={safePage === totalPages}
                    onClick={() => handlePageChange(safePage + 1)}
                    className="inline-flex -skew-x-12 items-center justify-center rounded-md border border-brand-silver/50 bg-brand-white px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-brand-black shadow-sm transition-colors hover:border-brand-primary hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span className="inline-flex skew-x-12 items-center gap-1">
                      Siguiente
                      <ChevronRight
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                </div>
              </nav>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
