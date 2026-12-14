import { useCallback, useMemo, useState } from 'react'
import type {
  BackendCar,
  BackendEngine,
  BackendProduct,
  BackendProductCategory,
} from '../../common/api/domains/catalog-api'
import {
  CURRENT_MAX_VEHICLE_YEAR,
  type CatalogPageSize,
  type StockStatusFilter,
} from '../components/catalog/catalog-constants'
import type { CatalogProduct, CompatibilityScope } from '../types/operations'
import {
  extractCategoryOptions,
  matchesCategoryFilter,
} from '../utils/vehicle-filters'

export interface UseCatalogFiltersParams {
  products: ReadonlyArray<CatalogProduct>
  rawProductsMap: Record<string, BackendProduct>
  backendCars: ReadonlyArray<BackendCar>
  backendEngines: ReadonlyArray<BackendEngine>
  backendCategories: ReadonlyArray<BackendProductCategory>
}

/**
 * Hook de filtrado en cascada, opciones derivadas y paginación para Catálogo (BO-02).
 */
export function useCatalogFilters({
  products,
  rawProductsMap,
  backendCars,
  backendEngines,
  backendCategories,
}: UseCatalogFiltersParams) {
  const [searchTerm, setSearchTerm] = useState('')
  const [compatibilityFilter, setCompatibilityFilter] = useState<
    'ALL' | CompatibilityScope
  >('ALL')
  const [brandFilter, setBrandFilter] = useState('ALL')
  const [modelFilter, setModelFilter] = useState('ALL')
  const [yearFilter, setYearFilter] = useState('ALL')
  const [engineFilter, setEngineFilter] = useState('ALL')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [specFilter, setSpecFilter] = useState('ALL')
  const [stockStatusFilter, setStockStatusFilter] =
    useState<StockStatusFilter>('ALL')
  const [onlyDeterminant, setOnlyDeterminant] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [searchSuggestionsOpen, setSearchSuggestionsOpen] = useState(false)
  const [pageSize, setPageSize] = useState<CatalogPageSize>(50)
  const [currentPage, setCurrentPage] = useState(1)

  const formatEngineFilterLabel = useCallback(
    (eng: { code: string; displacementL: string }) =>
      `${eng.code} · ${eng.displacementL}L`,
    [],
  )

  const carMatchesYear = useCallback(
    (car: BackendCar, yearStr: string) => {
      if (yearStr === 'ALL') {
        return true
      }
      const year = Number(yearStr)
      const maxYear = car.yearTo ?? CURRENT_MAX_VEHICLE_YEAR
      return year >= car.yearFrom && year <= maxYear
    },
    [],
  )

  const brandOptions = useMemo(() => {
    const set = new Set<string>()
    for (const car of backendCars) {
      set.add(car.carModel.carBrand.name)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
  }, [backendCars])

  const modelOptions = useMemo(() => {
    const set = new Set<string>()
    for (const car of backendCars) {
      if (brandFilter === 'ALL' || car.carModel.carBrand.name === brandFilter) {
        set.add(car.carModel.name)
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
  }, [backendCars, brandFilter])

  const yearOptions = useMemo(() => {
    const years = new Set<number>()
    for (const car of backendCars) {
      if (brandFilter !== 'ALL' && car.carModel.carBrand.name !== brandFilter) {
        continue
      }
      if (modelFilter !== 'ALL' && car.carModel.name !== modelFilter) {
        continue
      }
      const end = Math.min(
        car.yearTo ?? CURRENT_MAX_VEHICLE_YEAR,
        CURRENT_MAX_VEHICLE_YEAR,
      )
      for (let y = car.yearFrom; y <= end; y += 1) {
        years.add(y)
      }
    }
    return Array.from(years)
      .sort((a, b) => b - a)
      .map(String)
  }, [backendCars, brandFilter, modelFilter])

  const engineOptions = useMemo(() => {
    if (backendEngines.length > 0) {
      const hasVehicleSelection =
        brandFilter !== 'ALL' || modelFilter !== 'ALL' || yearFilter !== 'ALL'
      if (hasVehicleSelection && backendCars.length > 0) {
        const set = new Set<string>()
        for (const car of backendCars) {
          if (
            (brandFilter === 'ALL' ||
              car.carModel.carBrand.name === brandFilter) &&
            (modelFilter === 'ALL' || car.carModel.name === modelFilter) &&
            carMatchesYear(car, yearFilter)
          ) {
            set.add(formatEngineFilterLabel(car.engine))
          }
        }
        return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
      }
      const set = new Set(backendEngines.map(formatEngineFilterLabel))
      return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
    }
    return []
  }, [
    backendEngines,
    backendCars,
    brandFilter,
    modelFilter,
    yearFilter,
    carMatchesYear,
    formatEngineFilterLabel,
  ])

  const categoryOptions = useMemo(() => {
    if (backendCategories.length > 0) {
      const set = new Set(backendCategories.map((c) => c.name))
      return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
    }
    return extractCategoryOptions(products)
  }, [backendCategories, products])

  const getProductSpecPairs = useCallback(
    (product: CatalogProduct): string[] => {
      const pairs = new Set<string>()
      const raw = rawProductsMap[product.id]
      if (raw) {
        const varName = raw.category.determinantVariableName?.trim()
        for (const comp of raw.productCompatibilities ?? []) {
          const val = comp.determinantVariableValue?.trim()
          if (varName && val) {
            pairs.add(`${varName}: ${val}`)
          } else if (val) {
            pairs.add(val)
          }
        }
      }
      if (product.determinantVariableName && product.determinantVariableValue) {
        pairs.add(
          `${product.determinantVariableName}: ${product.determinantVariableValue}`,
        )
      }
      return Array.from(pairs)
    },
    [rawProductsMap],
  )

  const specOptions = useMemo(() => {
    const set = new Set<string>()
    for (const product of products) {
      for (const pair of getProductSpecPairs(product)) {
        set.add(pair)
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))
  }, [products, getProductSpecPairs])

  const activeFilterCount =
    (brandFilter !== 'ALL' ? 1 : 0) +
    (modelFilter !== 'ALL' ? 1 : 0) +
    (yearFilter !== 'ALL' ? 1 : 0) +
    (engineFilter !== 'ALL' ? 1 : 0) +
    (categoryFilter !== 'ALL' ? 1 : 0) +
    (compatibilityFilter !== 'ALL' ? 1 : 0) +
    (specFilter !== 'ALL' ? 1 : 0) +
    (stockStatusFilter !== 'ALL' ? 1 : 0) +
    (onlyDeterminant ? 1 : 0)

  const hasActiveFilters = searchTerm.trim() !== '' || activeFilterCount > 0

  const handleClearAllFilters = () => {
    setSearchTerm('')
    setBrandFilter('ALL')
    setModelFilter('ALL')
    setYearFilter('ALL')
    setEngineFilter('ALL')
    setCategoryFilter('ALL')
    setCompatibilityFilter('ALL')
    setSpecFilter('ALL')
    setStockStatusFilter('ALL')
    setOnlyDeterminant(false)
    setCurrentPage(1)
  }

  const handleBrandChange = (nextBrand: string) => {
    setBrandFilter(nextBrand)
    if (nextBrand !== 'ALL') {
      const validModels = new Set(
        backendCars
          .filter((c) => c.carModel.carBrand.name === nextBrand)
          .map((c) => c.carModel.name),
      )
      if (modelFilter !== 'ALL' && !validModels.has(modelFilter)) {
        setModelFilter('ALL')
      }
    }
    setYearFilter('ALL')
    setEngineFilter('ALL')
    setCurrentPage(1)
  }

  const handleModelChange = (nextModel: string) => {
    setModelFilter(nextModel)
    setYearFilter('ALL')
    setEngineFilter('ALL')
    setCurrentPage(1)
  }

  const handleYearChange = (nextYear: string) => {
    setYearFilter(nextYear)
    setEngineFilter('ALL')
    setCurrentPage(1)
  }

  const filteredProducts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    return products.filter((product) => {
      const effectiveScope = product.compatibilityScope ?? 'specific'
      if (
        compatibilityFilter !== 'ALL' &&
        effectiveScope !== compatibilityFilter
      ) {
        return false
      }
      const raw = rawProductsMap[product.id]
      if (categoryFilter !== 'ALL') {
        if (raw) {
          if (raw.category.name !== categoryFilter) {
            return false
          }
        } else if (!matchesCategoryFilter(product, categoryFilter)) {
          return false
        }
      }
      const hasVehicleOrEngineFilter =
        brandFilter !== 'ALL' ||
        modelFilter !== 'ALL' ||
        yearFilter !== 'ALL' ||
        engineFilter !== 'ALL'
      if (hasVehicleOrEngineFilter) {
        if (effectiveScope === 'pending') {
          return false
        }
        if (effectiveScope !== 'universal') {
          if (raw) {
            const compats = raw.productCompatibilities ?? []
            const matchesBackendCompat = compats.some((c) => {
              const brandMatch =
                brandFilter === 'ALL' ||
                (c.car != null &&
                  c.car.carModel.carBrand.name === brandFilter)
              const modelMatch =
                modelFilter === 'ALL' ||
                (c.car != null && c.car.carModel.name === modelFilter)
              const yearMatch =
                yearFilter === 'ALL' ||
                (c.car != null && carMatchesYear(c.car, yearFilter))
              const engineTarget = c.car?.engine ?? c.engine
              const engineMatch =
                engineFilter === 'ALL' ||
                (engineTarget != null &&
                  formatEngineFilterLabel(engineTarget) === engineFilter)
              return brandMatch && modelMatch && yearMatch && engineMatch
            })
            if (!matchesBackendCompat) {
              return false
            }
          } else {
            const text = product.compatibleVehicles.toLowerCase()
            if (
              brandFilter !== 'ALL' &&
              !text.includes(brandFilter.toLowerCase())
            ) {
              return false
            }
            if (
              modelFilter !== 'ALL' &&
              !text.includes(modelFilter.toLowerCase())
            ) {
              return false
            }
            if (yearFilter !== 'ALL' && !text.includes(yearFilter)) {
              return false
            }
          }
        }
      }
      if (specFilter !== 'ALL') {
        const pairs = getProductSpecPairs(product)
        if (!pairs.includes(specFilter)) {
          return false
        }
      }
      if (stockStatusFilter !== 'ALL') {
        const qty = raw ? Number(raw.qtyAvailable) : product.stockAvailable
        if (stockStatusFilter === 'IN_STOCK' && qty <= 0) {
          return false
        }
        if (stockStatusFilter === 'OUT_OF_STOCK' && qty > 0) {
          return false
        }
        if (stockStatusFilter === 'ACTIVE' && !product.isActive) {
          return false
        }
        if (stockStatusFilter === 'INACTIVE' && product.isActive) {
          return false
        }
      }
      if (onlyDeterminant && !product.hasDeterminantVariable) {
        return false
      }
      if (!query) {
        return true
      }
      const matchesBase =
        product.sku.toLowerCase().includes(query) ||
        product.name.toLowerCase().includes(query) ||
        product.oemCode.toLowerCase().includes(query) ||
        product.brand.toLowerCase().includes(query) ||
        product.compatibleVehicles.toLowerCase().includes(query) ||
        (product.determinantVariableValue?.toLowerCase().includes(query) ??
          false) ||
        product.equivalences.some(
          (eq) =>
            eq.sku.toLowerCase().includes(query) ||
            eq.brand.toLowerCase().includes(query),
        )
      if (matchesBase) {
        return true
      }
      if (raw) {
        const matchesAlt = (raw.productAlternateCodes ?? []).some(
          (alt) =>
            alt.alternateCode.toLowerCase().includes(query) ||
            (alt.brandReference?.toLowerCase().includes(query) ?? false),
        )
        const matchesCompatSpec = (raw.productCompatibilities ?? []).some(
          (comp) =>
            comp.determinantVariableValue?.toLowerCase().includes(query) ??
            false,
        )
        const matchesEq =
          (raw.productEquivalencesAsProduct ?? []).some(
            (eq) =>
              (eq.equivalentProduct?.internalSku
                .toLowerCase()
                .includes(query) ??
                false) ||
              (eq.equivalentProduct?.name.toLowerCase().includes(query) ??
                false),
          ) ||
          (raw.productEquivalencesAsEquivalentProduct ?? []).some(
            (eq) =>
              (eq.product?.internalSku.toLowerCase().includes(query) ??
                false) ||
              (eq.product?.name.toLowerCase().includes(query) ?? false),
          )
        return matchesAlt || matchesCompatSpec || matchesEq
      }
      return false
    })
  }, [
    products,
    rawProductsMap,
    searchTerm,
    compatibilityFilter,
    categoryFilter,
    brandFilter,
    modelFilter,
    yearFilter,
    engineFilter,
    specFilter,
    stockStatusFilter,
    onlyDeterminant,
    carMatchesYear,
    formatEngineFilterLabel,
    getProductSpecPairs,
  ])

  const totalCatalogCount = filteredProducts.length
  const totalPages = Math.max(1, Math.ceil(totalCatalogCount / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageStartIndex = (safeCurrentPage - 1) * pageSize
  const paginatedProducts = useMemo(
    () => filteredProducts.slice(pageStartIndex, pageStartIndex + pageSize),
    [filteredProducts, pageStartIndex, pageSize],
  )
  const showingFrom = totalCatalogCount === 0 ? 0 : pageStartIndex + 1
  const showingTo = Math.min(pageStartIndex + pageSize, totalCatalogCount)

  return {
    searchTerm,
    setSearchTerm,
    compatibilityFilter,
    setCompatibilityFilter,
    brandFilter,
    modelFilter,
    yearFilter,
    engineFilter,
    setEngineFilter,
    categoryFilter,
    setCategoryFilter,
    specFilter,
    setSpecFilter,
    stockStatusFilter,
    setStockStatusFilter,
    onlyDeterminant,
    setOnlyDeterminant,
    filtersOpen,
    setFiltersOpen,
    searchSuggestionsOpen,
    setSearchSuggestionsOpen,
    pageSize,
    setPageSize,
    currentPage,
    setCurrentPage,
    brandOptions,
    modelOptions,
    yearOptions,
    engineOptions,
    categoryOptions,
    specOptions,
    activeFilterCount,
    hasActiveFilters,
    handleClearAllFilters,
    handleBrandChange,
    handleModelChange,
    handleYearChange,
    filteredProducts,
    totalCatalogCount,
    totalPages,
    safeCurrentPage,
    paginatedProducts,
    showingFrom,
    showingTo,
  }
}
