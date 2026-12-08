import type { CatalogPart } from '../data/mock-catalog'
import type {
  AvailabilityStatus,
  DecimalString,
  TechnicalSource,
} from '../types/domain'
import { parseDecimal } from '../utils/formatters'
import { graphqlRequest } from './graphql-client'

/**
 * Tipos públicos de la API GraphQL de Stock (SE-01) y Catalog.
 * Cumplen RN-19: nunca solicitan ni exponen costos, márgenes, ubicaciones ni cantidades reservadas.
 */

export type GqlAvailability = 'AVAILABLE' | 'OUT_OF_STOCK'
export type GqlCompatibilityLevel = 'VEHICLE' | 'ENGINE' | 'UNIVERSAL'
export type GqlVariantKind = 'VEHICLE' | 'TECHNICAL'

export interface GqlPublicPrice {
  usd: DecimalString | null
  ves: DecimalString | null
  rateDate: string | null
  quoteRequired: boolean
}

export interface GqlPublicCategory {
  name: string
  slug: string
}

export interface GqlTechnicalSourceRef {
  title: string
  version: string
}

export interface GqlPublicCompatibility {
  level: GqlCompatibilityLevel
  determinantValue: string | null
  sources: GqlTechnicalSourceRef[]
}

export interface GqlPublicProductSummary {
  id: string
  oemCode: string
  name: string
  manufacturerBrand: string
  availability: GqlAvailability
  price: GqlPublicPrice
}

export interface GqlPublicProduct extends GqlPublicProductSummary {
  description: string | null
  category: GqlPublicCategory
  alternateCodes: string[]
  technicalSpecs: Record<string, unknown> | null
  equivalents: GqlPublicProductSummary[]
  compatibility: GqlPublicCompatibility | null
}

export interface GqlSearchMessage {
  code: string
  text: string
}

export interface GqlProductSearchResult {
  __typename?: 'ProductSearchResult'
  total: number
  items: GqlPublicProduct[]
  emptyMessage: GqlSearchMessage | null
}

export interface GqlVariantOption {
  value: string
  label: string
}

export interface GqlVariantRequired {
  __typename: 'VariantRequired'
  kind: GqlVariantKind
  field: string
  variable: string
  options: GqlVariantOption[]
}

export type GqlVehicleSearchResult = GqlProductSearchResult | GqlVariantRequired

export interface GqlVehicleOption {
  id: string
  name: string
}

export interface GqlCatalogCategory {
  id: string
  name: string
  slug: string
  sortOrder: number
  warrantyCoverageDays: number
  determinantVariableName: string | null
  isActive: boolean
  parentId: string | null
}

export interface GqlCatalogProduct {
  publicId: string
  oemCode: string
  name: string
  description: string | null
  manufacturerBrand: string
  fitmentType: 'SPECIFIC' | 'UNIVERSAL'
  priceUsd: DecimalString
  qtyAvailable: DecimalString
  technicalSpecs: Record<string, unknown> | null
  category: {
    id: string
    name: string
    slug: string
    determinantVariableName: string | null
  }
  productAlternateCodes?: Array<{
    alternateCode: string
  }>
}

export interface VehicleSearchParams {
  brandId: string
  modelId: string
  year: number
  carId?: string
  categoryId?: string
  determinantValue?: string
}

/**
 * Repuesto adaptado desde la API GraphQL para las vistas de catálogo y detalle.
 */
export interface ApiCatalogPart extends CatalogPart {
  categorySlug?: string
  priceVes?: DecimalString | null
  rateDate?: string | null
  quoteRequired?: boolean
  technicalSpecs?: Record<string, unknown> | null
  equivalents?: GqlPublicProductSummary[]
  compatibilityLevel?: GqlCompatibilityLevel | null
  compatibilitySources?: GqlTechnicalSourceRef[]
}

const QUERY_PRODUCT_CATEGORIES = `
  query ProductCategories($filter: ProductCategoryFilter) {
    productCategories(filter: $filter, take: 50) {
      id
      name
      slug
      sortOrder
      warrantyCoverageDays
      determinantVariableName
      isActive
      parentId
    }
  }
`

const QUERY_CATALOG_PRODUCTS = `
  query CatalogProducts($filter: ProductFilter, $take: Int) {
    products(filter: $filter, take: $take) {
      publicId
      oemCode
      name
      description
      manufacturerBrand
      fitmentType
      priceUsd
      qtyAvailable
      technicalSpecs
      category {
        id
        name
        slug
        determinantVariableName
      }
      productAlternateCodes(take: 20) {
        alternateCode
      }
    }
  }
`

const QUERY_SEARCH_BY_CODE = `
  query SearchByCode($code: String) {
    searchByCode(code: $code) {
      total
      emptyMessage {
        code
        text
      }
      items {
        id
        oemCode
        name
        manufacturerBrand
        description
        category {
          name
          slug
        }
        alternateCodes
        technicalSpecs
        availability
        price {
          usd
          ves
          rateDate
          quoteRequired
        }
        equivalents {
          id
          oemCode
          name
          manufacturerBrand
          availability
          price {
            usd
            ves
            rateDate
            quoteRequired
          }
        }
      }
    }
  }
`

const QUERY_VEHICLE_BRANDS = `
  query VehicleBrands {
    vehicleBrands {
      id
      name
    }
  }
`

const QUERY_VEHICLE_MODELS = `
  query VehicleModels($brandId: BigInt) {
    vehicleModels(brandId: $brandId) {
      id
      name
    }
  }
`

const QUERY_VEHICLE_YEARS = `
  query VehicleYears($modelId: BigInt) {
    vehicleYears(modelId: $modelId)
  }
`

const QUERY_SEARCH_BY_VEHICLE = `
  query SearchByVehicle($input: VehicleSearchInput!) {
    searchByVehicle(input: $input) {
      __typename
      ... on VariantRequired {
        kind
        field
        variable
        options {
          value
          label
        }
      }
      ... on ProductSearchResult {
        total
        emptyMessage {
          code
          text
        }
        items {
          id
          oemCode
          name
          manufacturerBrand
          description
          category {
            name
            slug
          }
          alternateCodes
          technicalSpecs
          availability
          price {
            usd
            ves
            rateDate
            quoteRequired
          }
          equivalents {
            id
            oemCode
            name
            manufacturerBrand
            availability
            price {
              usd
              ves
              rateDate
              quoteRequired
            }
          }
          compatibility {
            level
            determinantValue
            sources {
              title
              version
            }
          }
        }
      }
    }
  }
`

/**
 * Convierte el estado de disponibilidad GraphQL al estado del dominio web.
 */
export function mapGqlAvailability(
  availability: GqlAvailability,
): AvailabilityStatus {
  return availability === 'AVAILABLE' ? 'DISPONIBLE' : 'AGOTADO'
}

/**
 * Construye una fuente técnica legible a partir de las fuentes citadas por la API.
 */
function buildTechnicalSource(
  sources: GqlTechnicalSourceRef[] | undefined,
  manufacturerBrand: string,
): TechnicalSource {
  const primary = sources?.[0]
  if (primary) {
    return {
      title: primary.title,
      version: primary.version,
      page: 'Verificado en catálogo',
    }
  }
  return {
    title: `Catálogo técnico ${manufacturerBrand}`,
    version: 'Vigente',
    page: 'Ficha oficial',
  }
}

/**
 * Adapta un `PublicProduct` del módulo Stock al modelo `ApiCatalogPart`.
 */
export function mapPublicProductToCatalogPart(
  product: GqlPublicProduct,
  determinantVariableName?: string,
): ApiCatalogPart {
  const quoteRequired = product.price.quoteRequired || product.price.usd === null
  const determinantValue = product.compatibility?.determinantValue ?? undefined

  return {
    publicId: product.id,
    code: product.oemCode,
    alternateCodes: product.alternateCodes ?? [],
    name: product.name,
    description:
      product.description?.trim() ||
      `Repuesto ${product.manufacturerBrand} para línea ${product.category.name}.`,
    brand: product.manufacturerBrand,
    category: product.category.name,
    categorySlug: product.category.slug,
    availability: mapGqlAvailability(product.availability),
    priceUsd: quoteRequired ? null : product.price.usd,
    priceVes: quoteRequired ? null : product.price.ves,
    rateDate: product.price.rateDate,
    quoteRequired,
    determinantVariableName:
      determinantValue ? (determinantVariableName ?? 'Especificación') : undefined,
    determinantVariableValue: determinantValue,
    source: buildTechnicalSource(
      product.compatibility?.sources,
      product.manufacturerBrand,
    ),
    compatibleVehicles: [],
    technicalSpecs: product.technicalSpecs ?? null,
    equivalents: product.equivalents ?? [],
    compatibilityLevel: product.compatibility?.level ?? null,
    compatibilitySources: product.compatibility?.sources ?? [],
  }
}

/**
 * Adapta un `Product` del módulo Catalog al modelo público `ApiCatalogPart`
 * sin exponer cantidades exactas ni campos internos (RN-19).
 */
export function mapCatalogProductToCatalogPart(
  product: GqlCatalogProduct,
): ApiCatalogPart {
  const numericPrice = parseDecimal(product.priceUsd)
  const quoteRequired = !Number.isFinite(numericPrice) || numericPrice <= 0
  const hasStock = parseDecimal(product.qtyAvailable) > 0

  return {
    publicId: product.publicId,
    code: product.oemCode,
    alternateCodes:
      product.productAlternateCodes?.map((item) => item.alternateCode) ?? [],
    name: product.name,
    description:
      product.description?.trim() ||
      `Repuesto ${product.manufacturerBrand} para línea ${product.category.name}.`,
    brand: product.manufacturerBrand,
    category: product.category.name,
    categorySlug: product.category.slug,
    availability: hasStock ? 'DISPONIBLE' : 'AGOTADO',
    priceUsd: quoteRequired ? null : product.priceUsd,
    quoteRequired,
    source: buildTechnicalSource(undefined, product.manufacturerBrand),
    compatibleVehicles: [],
    technicalSpecs: product.technicalSpecs ?? null,
    equivalents: [],
    compatibilityLevel: product.fitmentType === 'UNIVERSAL' ? 'UNIVERSAL' : null,
    compatibilitySources: [],
  }
}

/**
 * Obtiene las categorías raíz activas del catálogo.
 */
export async function fetchProductCategories(
  signal?: AbortSignal,
): Promise<GqlCatalogCategory[]> {
  const data = await graphqlRequest<
    { productCategories: GqlCatalogCategory[] },
    { filter: { rootsOnly: boolean; isActive: boolean } }
  >(
    QUERY_PRODUCT_CATEGORIES,
    { filter: { rootsOnly: true, isActive: true } },
    { signal },
  )
  return data.productCategories
}

/**
 * Lista los productos activos del catálogo público filtrados opcionalmente por categoría o texto.
 */
export async function fetchCatalogProducts(
  options?: {
    categoryId?: string
    search?: string
    take?: number
  },
  signal?: AbortSignal,
): Promise<GqlCatalogProduct[]> {
  const filter: Record<string, unknown> = { isActive: true }
  if (options?.categoryId) {
    filter.categoryId = options.categoryId
  }
  if (options?.search && options.search.trim().length > 0) {
    filter.search = options.search.trim()
  }

  const data = await graphqlRequest<
    { products: GqlCatalogProduct[] },
    { filter: Record<string, unknown>; take: number }
  >(
    QUERY_CATALOG_PRODUCTS,
    { filter, take: options?.take ?? 50 },
    { signal },
  )
  return data.products
}

/**
 * Busca repuestos por código OEM o alterno normalizado (SE-01).
 */
export async function searchPartsByCode(
  code: string,
  signal?: AbortSignal,
): Promise<GqlProductSearchResult> {
  const data = await graphqlRequest<
    { searchByCode: GqlProductSearchResult },
    { code: string }
  >(QUERY_SEARCH_BY_CODE, { code }, { signal })
  return data.searchByCode
}

/**
 * Obtiene las marcas de vehículos con aplicaciones activas en el catálogo.
 */
export async function fetchVehicleBrands(
  signal?: AbortSignal,
): Promise<GqlVehicleOption[]> {
  const data = await graphqlRequest<{ vehicleBrands: GqlVehicleOption[] }>(
    QUERY_VEHICLE_BRANDS,
    undefined,
    { signal },
  )
  return data.vehicleBrands
}

/**
 * Obtiene los modelos activos de una marca de vehículo.
 */
export async function fetchVehicleModels(
  brandId: string,
  signal?: AbortSignal,
): Promise<GqlVehicleOption[]> {
  const data = await graphqlRequest<
    { vehicleModels: GqlVehicleOption[] },
    { brandId: string }
  >(QUERY_VEHICLE_MODELS, { brandId }, { signal })
  return data.vehicleModels
}

/**
 * Obtiene los años disponibles para un modelo de vehículo.
 */
export async function fetchVehicleYears(
  modelId: string,
  signal?: AbortSignal,
): Promise<number[]> {
  const data = await graphqlRequest<
    { vehicleYears: number[] },
    { modelId: string }
  >(QUERY_VEHICLE_YEARS, { modelId }, { signal })
  return data.vehicleYears
}

/**
 * Busca repuestos compatibles con un vehículo, manejando desempate `VariantRequired` (RN-01).
 */
export async function searchPartsByVehicle(
  input: VehicleSearchParams,
  signal?: AbortSignal,
): Promise<GqlVehicleSearchResult> {
  const payload: Record<string, unknown> = {
    brandId: input.brandId,
    modelId: input.modelId,
    year: input.year,
  }
  if (input.carId) {
    payload.carId = input.carId
  }
  if (input.categoryId) {
    payload.categoryId = input.categoryId
  }
  if (input.determinantValue) {
    payload.determinantValue = input.determinantValue
  }

  const data = await graphqlRequest<
    { searchByVehicle: GqlVehicleSearchResult },
    { input: Record<string, unknown> }
  >(QUERY_SEARCH_BY_VEHICLE, { input: payload }, { signal })
  return data.searchByVehicle
}
