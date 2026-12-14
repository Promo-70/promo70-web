import {
  createBackendProduct,
  createProductAlternateCode,
  createProductCompatibility,
  createProductEquivalence,
  getBackendProduct,
  listBackendCars,
  listBackendCategories,
  listBackendEngines,
  listBackendManufacturers,
  listBackendProducts,
  listBackendTechnicalSources,
  listBackendUnitMeasures,
  listProductAlternateCodes,
  listProductCompatibilities,
  listProductEquivalences,
  updateBackendProduct,
  updateProductCompatibility,
  type BackendCar,
  type BackendEngine,
  type BackendFitmentType,
  type BackendManufacturer,
  type BackendProduct,
  type BackendProductCategory,
  type BackendTechnicalSource,
  type BackendUnitMeasure,
} from '../../common/api/domains/catalog-api'
import { GraphQLRequestError } from '../../common/api/graphql-client'
import type {
  CatalogProduct,
  CompatibilityScope,
  ProductEquivalence,
} from '../types/operations'

/**
 * Puerto desacoplado de acceso al catálogo maestro de repuestos (BO-02).
 */
export interface CatalogServicePort {
  listProducts: () => Promise<ReadonlyArray<CatalogProduct>>
  createProduct: (product: CatalogProduct) => Promise<CatalogProduct>
  updateProduct: (product: CatalogProduct) => Promise<CatalogProduct>
}

export interface LocalCatalogServiceHandlers {
  getProducts: () => ReadonlyArray<CatalogProduct>
  upsertProduct: (product: CatalogProduct, isEdit: boolean) => void
}

export interface CatalogBootstrapData {
  products: CatalogProduct[]
  rawProducts: BackendProduct[]
  categories: BackendProductCategory[]
  manufacturers: BackendManufacturer[]
  unitMeasures: BackendUnitMeasure[]
  technicalSources: BackendTechnicalSource[]
  cars: BackendCar[]
  engines: BackendEngine[]
}

export interface DraftAlternateCodeInput {
  alternateCode: string
  brandReference: string
  technicalSourceId: string
}

export interface DraftCompatibilityInput {
  carId: string
  engineId: string
  technicalSourceId: string
  determinantVariableValue: string
  notes: string
}

export interface DraftEquivalenceInput {
  equivalentProductId: string
  technicalSourceId: string
  isBidirectional: boolean
  notes: string
}

export interface SaveBackendCatalogInput {
  editingProductId: string | null
  categoryId: string
  unitMeasureId: string
  oemCode: string
  internalSku: string
  name: string
  manufacturerId: string
  costUsd: string
  priceUsd: string
  isActive: boolean
  compatibilityScope: CompatibilityScope
  newAlternateCodes?: ReadonlyArray<DraftAlternateCodeInput>
  newCompatibilities?: ReadonlyArray<DraftCompatibilityInput>
  newEquivalences?: ReadonlyArray<DraftEquivalenceInput>
}

function computeMargin(costUsd: string, priceUsd: string): number {
  const cost = Number(costUsd)
  const price = Number(priceUsd)
  if (!Number.isFinite(cost) || cost <= 0 || !Number.isFinite(price)) {
    return 0
  }
  return Number((((price - cost) / cost) * 100).toFixed(2))
}

function formatCompatibilityVehiclesSummary(product: BackendProduct): string {
  if (product.fitmentType === 'UNIVERSAL') {
    return 'Aplicación Universal Verificada'
  }
  const compatibilities = product.productCompatibilities ?? []
  if (compatibilities.length === 0) {
    return 'Por asignar compatibilidad'
  }
  const varName = product.category.determinantVariableName?.trim()
  const labels = compatibilities
    .map((c) => {
      const detPart = c.determinantVariableValue
        ? ` · ${varName ? `${varName}: ` : ''}${c.determinantVariableValue}`
        : ''
      const sourcePart = c.technicalSource?.title
        ? ` (${c.technicalSource.title})`
        : ''
      if (c.car) {
        const yearRange = c.car.yearTo
          ? `${c.car.yearFrom}–${c.car.yearTo}`
          : `${c.car.yearFrom}+`
        const trimPart = c.car.versionTrim ? ` ${c.car.versionTrim}` : ''
        return `${c.car.carModel.carBrand.name} ${c.car.carModel.name} (${yearRange}${trimPart}) · ${c.car.engine.code} ${c.car.engine.displacementL}L${detPart}${sourcePart}`
      }
      if (c.engine) {
        return `Motor ${c.engine.code} ${c.engine.displacementL}L${detPart}${sourcePart}`
      }
      return null
    })
    .filter((v): v is string => Boolean(v))

  if (labels.length === 0) {
    return `${compatibilities.length} compatibilidad(es) verificada(s)`
  }
  return labels.slice(0, 2).join(', ') + (labels.length > 2 ? ` (+${labels.length - 2})` : '')
}

function mapBackendEquivalences(product: BackendProduct): ProductEquivalence[] {
  const asSource = (product.productEquivalencesAsProduct ?? []).map((eq) => ({
    sku: eq.equivalentProduct?.internalSku ?? eq.equivalentProductId,
    brand: eq.equivalentProduct?.manufacturer?.name ?? 'Equivalente',
    type: (eq.isBidirectional ? 'Directo' : 'Condicionado') as
      | 'Directo'
      | 'Condicionado',
  }))
  const asTarget = (product.productEquivalencesAsEquivalentProduct ?? []).map(
    (eq) => ({
      sku: eq.product?.internalSku ?? eq.productId,
      brand: eq.product?.manufacturer?.name ?? 'Equivalente',
      type: (eq.isBidirectional ? 'Directo' : 'Condicionado') as
        | 'Directo'
        | 'Condicionado',
    }),
  )
  return [...asSource, ...asTarget]
}

/**
 * Convierte un producto GraphQL de promo70-backend al modelo visual CatalogProduct de BO-02.
 */
export function mapBackendProductToCatalog(
  product: BackendProduct,
): CatalogProduct {
  const compatibilities = product.productCompatibilities ?? []
  const firstCompat = compatibilities[0]
  const scope: CompatibilityScope =
    product.fitmentType === 'UNIVERSAL'
      ? 'universal'
      : compatibilities.length > 0
        ? 'specific'
        : 'pending'

  const determinantName =
    product.category.determinantVariableName ?? undefined
  const determinantValue = firstCompat?.determinantVariableValue ?? undefined

  return {
    id: product.id,
    sku: product.internalSku,
    name: product.name,
    brand: product.manufacturer?.name ?? '',
    gama: 'OEM',
    category: product.category.name,
    oemCode: product.oemCode,
    costUsd: Number(product.costUsd || 0).toFixed(2),
    marginPercent: computeMargin(product.costUsd, product.priceUsd),
    priceUsd: Number(product.priceUsd || 0).toFixed(2),
    isActive: product.isActive,
    isKit: false,
    kitComponents: [],
    hasDeterminantVariable: Boolean(determinantName || determinantValue),
    determinantVariableName: determinantName,
    determinantVariableValue: determinantValue,
    compatibilityScope: scope,
    technicalSource: firstCompat?.technicalSource?.title ?? undefined,
    verifiedBy:
      firstCompat?.verifiedByUser?.email ??
      firstCompat?.verifiedByUser?.fullName ??
      undefined,
    equivalences: mapBackendEquivalences(product),
    warehouseLocation: 'Almacén Principal',
    stockAvailable: Number(product.qtyAvailable) || 0,
    compatibleVehicles: formatCompatibilityVehiclesSummary(product),
  }
}

/**
 * Carga catálogo y maestros auxiliares (categorías, unidades, fuentes, vehículos, motores) desde /graphql.
 */
export async function loadCatalogBootstrap(
  accessToken?: string | null,
): Promise<CatalogBootstrapData> {
  const [
    rawProducts,
    categories,
    manufacturers,
    unitMeasures,
    technicalSources,
    cars,
    engines,
  ] = await Promise.all([
    listBackendProducts({ take: 200 }, accessToken),
    listBackendCategories(accessToken),
    listBackendManufacturers(accessToken),
    listBackendUnitMeasures(accessToken),
    listBackendTechnicalSources(accessToken),
    listBackendCars(accessToken),
    listBackendEngines(accessToken),
  ])

  return {
    products: rawProducts.map(mapBackendProductToCatalog),
    rawProducts,
    categories,
    manufacturers,
    unitMeasures,
    technicalSources,
    cars,
    engines,
  }
}

function requireBearerToken(accessToken: string | null): string {
  if (!accessToken) {
    throw new GraphQLRequestError({
      message:
        'Debes iniciar sesión con un token válido para registrar códigos alternos, compatibilidades o equivalencias.',
      extensions: { code: 'UNAUTHENTICATED' },
    })
  }
  return accessToken
}

/**
 * Crea o actualiza un producto en /graphql junto a sus nuevos códigos alternos, compatibilidades y equivalencias.
 */
export async function saveBackendCatalogProduct(
  input: SaveBackendCatalogInput,
  accessToken: string | null,
): Promise<{ raw: BackendProduct; mapped: CatalogProduct }> {
  const fitmentType: BackendFitmentType =
    input.compatibilityScope === 'universal' ? 'UNIVERSAL' : 'SPECIFIC'

  const payload = {
    categoryId: input.categoryId || null,
    unitMeasureId: input.unitMeasureId || null,
    oemCode: input.oemCode.trim().toUpperCase(),
    internalSku: input.internalSku.trim().toUpperCase(),
    name: input.name.trim(),
    manufacturerId: input.manufacturerId || null,
    fitmentType,
    priceUsd: Number(input.priceUsd || 0).toFixed(2),
    costUsd: Number(input.costUsd || 0).toFixed(2),
    isActive: input.isActive,
  }

  const savedProduct = input.editingProductId
    ? await updateBackendProduct(input.editingProductId, payload, accessToken)
    : await createBackendProduct(payload, accessToken)

  const altCodes = input.newAlternateCodes ?? []
  const compatibilities =
    fitmentType === 'SPECIFIC' ? (input.newCompatibilities ?? []) : []
  const equivalences = input.newEquivalences ?? []

  if (
    altCodes.length > 0 ||
    compatibilities.length > 0 ||
    equivalences.length > 0
  ) {
    const token = requireBearerToken(accessToken)

    try {
      for (const alt of altCodes) {
        await createProductAlternateCode(
          {
            productId: savedProduct.id,
            alternateCode: alt.alternateCode.trim().toUpperCase(),
            brandReference: alt.brandReference.trim() || null,
            technicalSourceId: alt.technicalSourceId,
          },
          token,
        )
      }

      for (const comp of compatibilities) {
        await createProductCompatibility(
          {
            productId: savedProduct.id,
            carId: comp.carId || null,
            engineId: comp.carId ? null : comp.engineId || null,
            technicalSourceId: comp.technicalSourceId,
            determinantVariableValue:
              comp.determinantVariableValue.trim() || null,
            notes: comp.notes.trim() || null,
          },
          token,
        )
      }

      for (const eq of equivalences) {
        await createProductEquivalence(
          {
            productId: savedProduct.id,
            equivalentProductId: eq.equivalentProductId,
            technicalSourceId: eq.technicalSourceId,
            isBidirectional: eq.isBidirectional,
            notes: eq.notes.trim() || null,
          },
          token,
        )
      }
    } catch (error) {
      if (error instanceof GraphQLRequestError) {
        throw error
      }
      throw new GraphQLRequestError({
        message:
          error instanceof Error
            ? error.message
            : 'No se pudieron registrar las relaciones técnicas del repuesto en el servidor.',
        extensions: { code: 'API-500' },
      })
    }
  }

  let refreshed =
    (await getBackendProduct(savedProduct.id, accessToken)) ?? savedProduct

  // Respaldo de hidratación si alguna relación recién creada no vino en la consulta anidada
  if (
    (altCodes.length > 0 &&
      (refreshed.productAlternateCodes?.length ?? 0) === 0) ||
    (compatibilities.length > 0 &&
      (refreshed.productCompatibilities?.length ?? 0) === 0) ||
    (equivalences.length > 0 &&
      (refreshed.productEquivalencesAsProduct?.length ?? 0) === 0)
  ) {
    const [freshAlts, freshCompats, freshEqs] = await Promise.all([
      altCodes.length > 0 &&
      (refreshed.productAlternateCodes?.length ?? 0) === 0
        ? listProductAlternateCodes(savedProduct.id, accessToken).catch(
            () => refreshed.productAlternateCodes ?? [],
          )
        : Promise.resolve(refreshed.productAlternateCodes ?? []),
      compatibilities.length > 0 &&
      (refreshed.productCompatibilities?.length ?? 0) === 0
        ? listProductCompatibilities(savedProduct.id, accessToken).catch(
            () => refreshed.productCompatibilities ?? [],
          )
        : Promise.resolve(refreshed.productCompatibilities ?? []),
      equivalences.length > 0 &&
      (refreshed.productEquivalencesAsProduct?.length ?? 0) === 0
        ? listProductEquivalences(savedProduct.id, accessToken).catch(
            () => refreshed.productEquivalencesAsProduct ?? [],
          )
        : Promise.resolve(refreshed.productEquivalencesAsProduct ?? []),
    ])

    refreshed = {
      ...refreshed,
      productAlternateCodes: freshAlts,
      productCompatibilities: freshCompats,
      productEquivalencesAsProduct: freshEqs,
    }
  }

  return {
    raw: refreshed,
    mapped: mapBackendProductToCatalog(refreshed),
  }
}

/**
 * Actualiza una compatibilidad existente en /graphql y recarga el producto actualizado.
 */
export async function updateBackendCompatibility(
  params: {
    productId: string
    compatibilityId: string
    technicalSourceId: string
    determinantVariableValue: string
    notes: string
  },
  accessToken: string | null,
): Promise<{ raw: BackendProduct; mapped: CatalogProduct }> {
  const token = requireBearerToken(accessToken)
  await updateProductCompatibility(
    params.compatibilityId,
    {
      technicalSourceId: params.technicalSourceId || null,
      determinantVariableValue:
        params.determinantVariableValue.trim() || null,
      notes: params.notes.trim() || null,
    },
    token,
  )
  const refreshed = await getBackendProduct(params.productId, token)
  if (!refreshed) {
    throw new GraphQLRequestError({
      message: 'No se pudo recargar el repuesto tras actualizar la compatibilidad.',
      extensions: { code: 'NOT_FOUND' },
    })
  }
  return {
    raw: refreshed,
    mapped: mapBackendProductToCatalog(refreshed),
  }
}

/**
 * Implementación local de respaldo para entornos sin conexión.
 */
export function createLocalCatalogService(
  handlers: LocalCatalogServiceHandlers,
): CatalogServicePort {
  return {
    async listProducts() {
      return handlers.getProducts()
    },

    async createProduct(product) {
      handlers.upsertProduct(product, false)
      return product
    },

    async updateProduct(product) {
      handlers.upsertProduct(product, true)
      return product
    },
  }
}
