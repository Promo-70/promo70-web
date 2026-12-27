import { graphqlRequest } from '../graphql-client'

export type BackendFitmentType = 'SPECIFIC' | 'UNIVERSAL'

export interface BackendManufacturer {
  id: string
  publicId: string
  name: string
  isActive: boolean
}

export interface BackendProductCategory {
  id: string
  publicId: string
  name: string
  slug: string
  parentId: string | null
  sortOrder: number
  warrantyCoverageDays: number
  determinantVariableName: string | null
  isActive: boolean
}

export interface BackendUnitMeasure {
  id: string
  code: string
  name: string
}

export interface BackendTechnicalSource {
  id: string
  publicId: string
  title: string
  sourceType: string
  isActive: boolean
}

export interface BackendCar {
  id: string
  carModelId: string
  engineId: string
  yearFrom: number
  yearTo: number | null
  versionTrim: string | null
  transmission: string | null
  isActive: boolean
  carModel: {
    id: string
    name: string
    carBrand: {
      id: string
      name: string
    }
  }
  engine: {
    id: string
    code: string
    displacementL: string
  }
}

export interface BackendEngine {
  id: string
  code: string
  displacementL: string
  cylinders: number | null
  fuelType: string
  aspiration: string | null
  valveTrain: string | null
  manufacturer: string | null
  isActive: boolean
}

export interface BackendProductCompatibility {
  id: string
  publicId: string
  productId: string
  carId: string | null
  engineId: string | null
  technicalSourceId: string
  determinantVariableValue: string | null
  notes: string | null
  verifiedBy: string
  createdAt: string
  verifiedByUser?: {
    id: string
    fullName: string
    email: string
  } | null
  technicalSource?: {
    id: string
    title: string
    sourceType: string
  } | null
  car?: BackendCar | null
  engine?: BackendEngine | null
}

export interface BackendVehicleOption {
  id: string
  name: string
}

export interface BackendProductAlternateCode {
  id: string
  publicId: string
  productId: string
  alternateCode: string
  brandReference: string | null
  technicalSourceId: string
  createdBy: string
  technicalSource?: {
    id: string
    title: string
    sourceType: string
  } | null
}

export interface BackendProductEquivalence {
  id: string
  publicId: string
  productId: string
  equivalentProductId: string
  technicalSourceId: string
  notes: string | null
  isBidirectional: boolean
  createdBy: string
  technicalSource?: {
    id: string
    title: string
    sourceType: string
  } | null
  product?: {
    id: string
    internalSku: string
    name: string
    manufacturer?: {
      id: string
      name: string
    } | null
  } | null
  equivalentProduct?: {
    id: string
    internalSku: string
    name: string
    manufacturer?: {
      id: string
      name: string
    } | null
  } | null
}

export interface BackendProductAlternateCodeCreateInput {
  productId?: string | null
  alternateCode?: string | null
  brandReference?: string | null
  technicalSourceId?: string | null
}

export interface BackendProductEquivalenceCreateInput {
  productId?: string | null
  equivalentProductId?: string | null
  technicalSourceId?: string | null
  notes?: string | null
  isBidirectional?: boolean | null
}

export interface BackendProduct {
  id: string
  publicId: string
  categoryId: string
  unitMeasureId: string
  taxId: string | null
  oemCode: string
  internalSku: string
  name: string
  description: string | null
  manufacturerId: string
  manufacturer: BackendManufacturer
  fitmentType: BackendFitmentType
  technicalSpecs: Record<string, unknown> | null
  priceUsd: string
  costUsd: string
  qtyAvailable: string
  qtyReserved: string
  qtyDamaged: string
  qtyInCustody: string
  isActive: boolean
  category: {
    id: string
    name: string
    slug: string
    determinantVariableName: string | null
  }
  unitMeasure: {
    id: string
    code: string
    name: string
  }
  productAlternateCodes?: ReadonlyArray<BackendProductAlternateCode>
  productEquivalencesAsProduct?: ReadonlyArray<BackendProductEquivalence>
  productEquivalencesAsEquivalentProduct?: ReadonlyArray<BackendProductEquivalence>
  productCompatibilities?: ReadonlyArray<BackendProductCompatibility>
}

export interface BackendProductFilter {
  categoryId?: string | null
  manufacturerId?: string | null
  isActive?: boolean | null
  fitmentType?: BackendFitmentType | null
  search?: string | null
}

export interface BackendProductCreateInput {
  categoryId?: string | null
  unitMeasureId?: string | null
  taxId?: string | null
  oemCode?: string | null
  internalSku?: string | null
  name?: string | null
  description?: string | null
  manufacturerId?: string | null
  fitmentType?: BackendFitmentType | null
  technicalSpecs?: Record<string, unknown> | null
  priceUsd?: string | null
  costUsd?: string | null
  isActive?: boolean | null
}

export type BackendProductUpdateInput = BackendProductCreateInput

export interface BackendProductCompatibilityCreateInput {
  productId?: string | null
  carId?: string | null
  engineId?: string | null
  technicalSourceId?: string | null
  determinantVariableValue?: string | null
  notes?: string | null
}

export interface BackendProductCompatibilityUpdateInput {
  technicalSourceId?: string | null
  determinantVariableValue?: string | null
  notes?: string | null
}

const PRODUCT_FIELDS = `
  id
  publicId
  categoryId
  unitMeasureId
  taxId
  oemCode
  internalSku
  name
  description
  manufacturerId
  manufacturer {
    id
    publicId
    name
    isActive
  }
  fitmentType
  technicalSpecs
  priceUsd
  costUsd
  qtyAvailable
  qtyReserved
  qtyDamaged
  qtyInCustody
  isActive
  category {
    id
    name
    slug
    determinantVariableName
  }
  unitMeasure {
    id
    code
    name
  }
  productCompatibilities(take: 50) {
    id
    publicId
    productId
    carId
    engineId
    technicalSourceId
    determinantVariableValue
    notes
    verifiedBy
    createdAt
    verifiedByUser {
      id
      fullName
      email
    }
    technicalSource {
      id
      title
      sourceType
    }
    car {
      id
      carModelId
      engineId
      yearFrom
      yearTo
      versionTrim
      transmission
      isActive
      carModel {
        id
        name
        carBrand {
          id
          name
        }
      }
      engine {
        id
        code
        displacementL
      }
    }
    engine {
      id
      code
      displacementL
      cylinders
      fuelType
      aspiration
      valveTrain
      manufacturer
      isActive
    }
  }
  productAlternateCodes(take: 50) {
    id
    publicId
    productId
    alternateCode
    brandReference
    technicalSourceId
    createdBy
    technicalSource {
      id
      title
      sourceType
    }
  }
  productEquivalencesAsProduct(take: 50) {
    id
    publicId
    productId
    equivalentProductId
    technicalSourceId
    notes
    isBidirectional
    createdBy
    technicalSource {
      id
      title
      sourceType
    }
    equivalentProduct {
      id
      internalSku
      name
      manufacturer {
        id
        name
      }
    }
  }
  productEquivalencesAsEquivalentProduct(take: 50) {
    id
    publicId
    productId
    equivalentProductId
    technicalSourceId
    notes
    isBidirectional
    createdBy
    technicalSource {
      id
      title
      sourceType
    }
    product {
      id
      internalSku
      name
      manufacturer {
        id
        name
      }
    }
  }
`

const PRODUCT_LIST_FIELDS = `
  id
  publicId
  categoryId
  unitMeasureId
  taxId
  oemCode
  internalSku
  name
  description
  manufacturerId
  manufacturer {
    id
    publicId
    name
    isActive
  }
  fitmentType
  priceUsd
  costUsd
  qtyAvailable
  qtyReserved
  qtyDamaged
  qtyInCustody
  isActive
  category {
    id
    name
    slug
    determinantVariableName
  }
  unitMeasure {
    id
    code
    name
  }
  productCompatibilities(take: 10) {
    id
    publicId
    productId
    carId
    engineId
    technicalSourceId
    determinantVariableValue
    car {
      id
      yearFrom
      yearTo
      versionTrim
      carModel {
        id
        name
        carBrand {
          id
          name
        }
      }
      engine {
        id
        code
        displacementL
      }
    }
    engine {
      id
      code
      displacementL
    }
  }
`

const LIST_PRODUCTS_QUERY = `
  query Products($filter: ProductFilter, $skip: Int, $take: Int) {
    products(filter: $filter, skip: $skip, take: $take) {
      ${PRODUCT_LIST_FIELDS}
    }
  }
`

const GET_PRODUCT_QUERY = `
  query Product($id: BigInt!) {
    product(id: $id) {
      ${PRODUCT_FIELDS}
    }
  }
`

const CREATE_PRODUCT_MUTATION = `
  mutation CreateProduct($data: ProductCreateInput!) {
    createProduct(data: $data) {
      ${PRODUCT_FIELDS}
    }
  }
`

const UPDATE_PRODUCT_MUTATION = `
  mutation UpdateProduct($id: BigInt!, $data: ProductUpdateInput!) {
    updateProduct(id: $id, data: $data) {
      ${PRODUCT_FIELDS}
    }
  }
`

const LIST_MANUFACTURERS_QUERY = `
  query Manufacturers($take: Int) {
    manufacturers(take: $take) {
      id
      publicId
      name
      isActive
    }
  }
`

const CREATE_MANUFACTURER_MUTATION = `
  mutation CreateManufacturer($data: ManufacturerCreateInput!) {
    createManufacturer(data: $data) {
      id
      publicId
      name
      isActive
    }
  }
`

const LIST_CATEGORIES_QUERY = `
  query ProductCategories($take: Int) {
    productCategories(take: $take) {
      id
      publicId
      name
      slug
      parentId
      sortOrder
      warrantyCoverageDays
      determinantVariableName
      isActive
    }
  }
`

const LIST_UNIT_MEASURES_QUERY = `
  query UnitMeasures($take: Int) {
    unitMeasures(take: $take) {
      id
      code
      name
    }
  }
`

const LIST_TECHNICAL_SOURCES_QUERY = `
  query TechnicalSources($take: Int) {
    technicalSources(take: $take) {
      id
      publicId
      title
      sourceType
      isActive
    }
  }
`

const LIST_CARS_QUERY = `
  query Cars($take: Int) {
    cars(take: $take) {
      id
      carModelId
      engineId
      yearFrom
      yearTo
      versionTrim
      transmission
      isActive
      carModel {
        id
        name
        carBrand {
          id
          name
        }
      }
      engine {
        id
        code
        displacementL
      }
    }
  }
`

const LIST_ENGINES_QUERY = `
  query Engines($take: Int) {
    engines(take: $take) {
      id
      code
      displacementL
      cylinders
      fuelType
      aspiration
      valveTrain
      manufacturer
      isActive
    }
  }
`

export interface BackendCatalogMasters {
  categories: BackendProductCategory[]
  manufacturers: BackendManufacturer[]
  unitMeasures: BackendUnitMeasure[]
  technicalSources: BackendTechnicalSource[]
  cars: BackendCar[]
  engines: BackendEngine[]
}

const CATALOG_MASTERS_QUERY = `
  query CatalogMasters {
    productCategories(take: 200) {
      id
      publicId
      name
      slug
      parentId
      sortOrder
      warrantyCoverageDays
      determinantVariableName
      isActive
    }
    manufacturers(take: 200) {
      id
      publicId
      name
      isActive
    }
    unitMeasures(take: 100) {
      id
      code
      name
    }
    technicalSources(take: 200) {
      id
      publicId
      title
      sourceType
      isActive
    }
    cars(take: 200) {
      id
      carModelId
      engineId
      yearFrom
      yearTo
      versionTrim
      transmission
      isActive
      carModel {
        id
        name
        carBrand {
          id
          name
        }
      }
      engine {
        id
        code
        displacementL
      }
    }
    engines(take: 200) {
      id
      code
      displacementL
      cylinders
      fuelType
      aspiration
      valveTrain
      manufacturer
      isActive
    }
  }
`

const CATALOG_MASTERS_CACHE_TTL_MS = 5 * 60 * 1000
let catalogMastersCache: {
  data: BackendCatalogMasters
  expiresAt: number
} | null = null

/**
 * Carga los 6 maestros auxiliares del catálogo en 1 sola petición GraphQL con caché en memoria (TTL 5 min).
 */
export async function listCatalogMasters(
  accessToken?: string | null,
  options?: { forceRefresh?: boolean },
): Promise<BackendCatalogMasters> {
  if (
    !options?.forceRefresh &&
    catalogMastersCache &&
    Date.now() < catalogMastersCache.expiresAt
  ) {
    return catalogMastersCache.data
  }

  const raw = await graphqlRequest<{
    productCategories: BackendProductCategory[]
    manufacturers: BackendManufacturer[]
    unitMeasures: BackendUnitMeasure[]
    technicalSources: BackendTechnicalSource[]
    cars: BackendCar[]
    engines: BackendEngine[]
  }>(CATALOG_MASTERS_QUERY, undefined, { accessToken })

  const data: BackendCatalogMasters = {
    categories: raw.productCategories,
    manufacturers: raw.manufacturers,
    unitMeasures: raw.unitMeasures,
    technicalSources: raw.technicalSources,
    cars: raw.cars,
    engines: raw.engines,
  }

  catalogMastersCache = {
    data,
    expiresAt: Date.now() + CATALOG_MASTERS_CACHE_TTL_MS,
  }

  return data
}

const LIST_COMPATIBILITIES_QUERY = `
  query ProductCompatibilities($productId: BigInt!, $skip: Int, $take: Int) {
    productCompatibilities(productId: $productId, skip: $skip, take: $take) {
      id
      publicId
      productId
      carId
      engineId
      technicalSourceId
      determinantVariableValue
      notes
      verifiedBy
      createdAt
      verifiedByUser {
        id
        fullName
        email
      }
      technicalSource {
        id
        title
        sourceType
      }
    }
  }
`

const CREATE_COMPATIBILITY_MUTATION = `
  mutation CreateProductCompatibility($data: ProductCompatibilityCreateInput!) {
    createProductCompatibility(data: $data) {
      id
      publicId
      productId
      carId
      engineId
      technicalSourceId
      determinantVariableValue
      notes
      verifiedBy
      createdAt
    }
  }
`

const UPDATE_COMPATIBILITY_MUTATION = `
  mutation UpdateProductCompatibility($id: BigInt!, $data: ProductCompatibilityUpdateInput!) {
    updateProductCompatibility(id: $id, data: $data) {
      id
      publicId
      productId
      carId
      engineId
      technicalSourceId
      determinantVariableValue
      notes
      verifiedBy
      createdAt
    }
  }
`

const LIST_ALTERNATE_CODES_QUERY = `
  query ProductAlternateCodes($productId: BigInt!) {
    productAlternateCodes(productId: $productId) {
      id
      publicId
      productId
      alternateCode
      brandReference
      technicalSourceId
      createdBy
      technicalSource {
        id
        title
        sourceType
      }
    }
  }
`

const CREATE_ALTERNATE_CODE_MUTATION = `
  mutation CreateAlternateCode($data: ProductAlternateCodeCreateInput!) {
    createProductAlternateCode(data: $data) {
      id
      publicId
      productId
      alternateCode
      brandReference
      technicalSourceId
      createdBy
    }
  }
`

const LIST_EQUIVALENCES_QUERY = `
  query ProductEquivalences($productId: BigInt!) {
    productEquivalences(productId: $productId) {
      id
      publicId
      productId
      equivalentProductId
      technicalSourceId
      notes
      isBidirectional
      createdBy
      technicalSource {
        id
        title
        sourceType
      }
      product {
        id
        internalSku
        name
        manufacturer {
          id
          name
        }
      }
      equivalentProduct {
        id
        internalSku
        name
        manufacturer {
          id
          name
        }
      }
    }
  }
`

const CREATE_EQUIVALENCE_MUTATION = `
  mutation CreateEquivalence($data: ProductEquivalenceCreateInput!) {
    createProductEquivalence(data: $data) {
      id
      publicId
      productId
      equivalentProductId
      technicalSourceId
      notes
      isBidirectional
      createdBy
    }
  }
`

const LIST_VEHICLE_BRANDS_QUERY = `
  query Brands {
    vehicleBrands {
      id
      name
    }
  }
`

const LIST_VEHICLE_MODELS_QUERY = `
  query Models($brandId: BigInt) {
    vehicleModels(brandId: $brandId) {
      id
      name
    }
  }
`

const LIST_VEHICLE_YEARS_QUERY = `
  query Years($modelId: BigInt) {
    vehicleYears(modelId: $modelId)
  }
`

export async function listBackendProducts(
  params?: { filter?: BackendProductFilter; skip?: number; take?: number },
  accessToken?: string | null,
): Promise<BackendProduct[]> {
  const data = await graphqlRequest<
    { products: BackendProduct[] },
    { filter?: BackendProductFilter; skip?: number; take?: number }
  >(
    LIST_PRODUCTS_QUERY,
    {
      filter: params?.filter,
      skip: params?.skip,
      take: params?.take ?? 200,
    },
    { accessToken },
  )
  return data.products
}

export async function getBackendProduct(
  id: string,
  accessToken?: string | null,
): Promise<BackendProduct | null> {
  const data = await graphqlRequest<
    { product: BackendProduct | null },
    { id: string }
  >(GET_PRODUCT_QUERY, { id }, { accessToken })
  return data.product
}

export async function createBackendProduct(
  input: BackendProductCreateInput,
  accessToken?: string | null,
): Promise<BackendProduct> {
  const data = await graphqlRequest<
    { createProduct: BackendProduct },
    { data: BackendProductCreateInput }
  >(CREATE_PRODUCT_MUTATION, { data: input }, { accessToken })
  return data.createProduct
}

export async function updateBackendProduct(
  id: string,
  input: BackendProductUpdateInput,
  accessToken?: string | null,
): Promise<BackendProduct> {
  const data = await graphqlRequest<
    { updateProduct: BackendProduct },
    { id: string; data: BackendProductUpdateInput }
  >(UPDATE_PRODUCT_MUTATION, { id, data: input }, { accessToken })
  return data.updateProduct
}

export async function listBackendManufacturers(
  accessToken?: string | null,
): Promise<BackendManufacturer[]> {
  const data = await graphqlRequest<
    { manufacturers: BackendManufacturer[] },
    { take: number }
  >(LIST_MANUFACTURERS_QUERY, { take: 200 }, { accessToken })
  return data.manufacturers
}

export async function createBackendManufacturer(
  name: string,
  accessToken: string,
): Promise<BackendManufacturer> {
  const data = await graphqlRequest<
    { createManufacturer: BackendManufacturer },
    { data: { name: string; isActive: boolean } }
  >(
    CREATE_MANUFACTURER_MUTATION,
    { data: { name: name.trim(), isActive: true } },
    { accessToken },
  )
  return data.createManufacturer
}

export async function listBackendCategories(
  accessToken?: string | null,
): Promise<BackendProductCategory[]> {
  const data = await graphqlRequest<
    { productCategories: BackendProductCategory[] },
    { take: number }
  >(LIST_CATEGORIES_QUERY, { take: 200 }, { accessToken })
  return data.productCategories
}

export async function listBackendUnitMeasures(
  accessToken?: string | null,
): Promise<BackendUnitMeasure[]> {
  const data = await graphqlRequest<
    { unitMeasures: BackendUnitMeasure[] },
    { take: number }
  >(LIST_UNIT_MEASURES_QUERY, { take: 100 }, { accessToken })
  return data.unitMeasures
}

export async function listBackendTechnicalSources(
  accessToken?: string | null,
): Promise<BackendTechnicalSource[]> {
  const data = await graphqlRequest<
    { technicalSources: BackendTechnicalSource[] },
    { take: number }
  >(LIST_TECHNICAL_SOURCES_QUERY, { take: 200 }, { accessToken })
  return data.technicalSources
}

export async function listBackendCars(
  accessToken?: string | null,
): Promise<BackendCar[]> {
  const data = await graphqlRequest<
    { cars: BackendCar[] },
    { take: number }
  >(LIST_CARS_QUERY, { take: 200 }, { accessToken })
  return data.cars
}

export async function listBackendEngines(
  accessToken?: string | null,
): Promise<BackendEngine[]> {
  const data = await graphqlRequest<
    { engines: BackendEngine[] },
    { take: number }
  >(LIST_ENGINES_QUERY, { take: 200 }, { accessToken })
  return data.engines
}

export async function listProductCompatibilities(
  productId: string,
  accessToken?: string | null,
): Promise<BackendProductCompatibility[]> {
  const data = await graphqlRequest<
    { productCompatibilities: BackendProductCompatibility[] },
    { productId: string; take: number }
  >(LIST_COMPATIBILITIES_QUERY, { productId, take: 50 }, { accessToken })
  return data.productCompatibilities
}

export async function createProductCompatibility(
  input: BackendProductCompatibilityCreateInput,
  accessToken: string,
): Promise<BackendProductCompatibility> {
  const data = await graphqlRequest<
    { createProductCompatibility: BackendProductCompatibility },
    { data: BackendProductCompatibilityCreateInput }
  >(CREATE_COMPATIBILITY_MUTATION, { data: input }, { accessToken })
  return data.createProductCompatibility
}

export async function updateProductCompatibility(
  id: string,
  input: BackendProductCompatibilityUpdateInput,
  accessToken: string,
): Promise<BackendProductCompatibility> {
  const data = await graphqlRequest<
    { updateProductCompatibility: BackendProductCompatibility },
    { id: string; data: BackendProductCompatibilityUpdateInput }
  >(UPDATE_COMPATIBILITY_MUTATION, { id, data: input }, { accessToken })
  return data.updateProductCompatibility
}

export async function listProductAlternateCodes(
  productId: string,
  accessToken?: string | null,
): Promise<BackendProductAlternateCode[]> {
  const data = await graphqlRequest<
    { productAlternateCodes: BackendProductAlternateCode[] },
    { productId: string }
  >(LIST_ALTERNATE_CODES_QUERY, { productId }, { accessToken })
  return data.productAlternateCodes
}

export async function createProductAlternateCode(
  input: BackendProductAlternateCodeCreateInput,
  accessToken: string,
): Promise<BackendProductAlternateCode> {
  const data = await graphqlRequest<
    { createProductAlternateCode: BackendProductAlternateCode },
    { data: BackendProductAlternateCodeCreateInput }
  >(CREATE_ALTERNATE_CODE_MUTATION, { data: input }, { accessToken })
  return data.createProductAlternateCode
}

export async function listProductEquivalences(
  productId: string,
  accessToken?: string | null,
): Promise<BackendProductEquivalence[]> {
  const data = await graphqlRequest<
    { productEquivalences: BackendProductEquivalence[] },
    { productId: string }
  >(LIST_EQUIVALENCES_QUERY, { productId }, { accessToken })
  return data.productEquivalences
}

export async function createProductEquivalence(
  input: BackendProductEquivalenceCreateInput,
  accessToken: string,
): Promise<BackendProductEquivalence> {
  const data = await graphqlRequest<
    { createProductEquivalence: BackendProductEquivalence },
    { data: BackendProductEquivalenceCreateInput }
  >(CREATE_EQUIVALENCE_MUTATION, { data: input }, { accessToken })
  return data.createProductEquivalence
}

export async function listVehicleBrands(
  accessToken?: string | null,
): Promise<BackendVehicleOption[]> {
  const data = await graphqlRequest<{ vehicleBrands: BackendVehicleOption[] }>(
    LIST_VEHICLE_BRANDS_QUERY,
    undefined,
    { accessToken },
  )
  return data.vehicleBrands
}

export async function listVehicleModels(
  brandId: string,
  accessToken?: string | null,
): Promise<BackendVehicleOption[]> {
  const data = await graphqlRequest<
    { vehicleModels: BackendVehicleOption[] },
    { brandId: string }
  >(LIST_VEHICLE_MODELS_QUERY, { brandId }, { accessToken })
  return data.vehicleModels
}

export async function listVehicleYears(
  modelId: string,
  accessToken?: string | null,
): Promise<number[]> {
  const data = await graphqlRequest<
    { vehicleYears: number[] },
    { modelId: string }
  >(LIST_VEHICLE_YEARS_QUERY, { modelId }, { accessToken })
  return data.vehicleYears
}
