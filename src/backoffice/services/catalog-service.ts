import type { CatalogProduct } from '../types/operations'

/**
 * Puerto desacoplado de acceso al catálogo maestro de repuestos (BO-02).
 * Permite sustituir la implementación en memoria por llamadas GraphQL (`/graphql`)
 * correspondientes a la integración con `promo70-backend` (`CAT-S1`).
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

/**
 * Implementación por defecto respaldada por el estado centralizado del Backoffice.
 *
 * Puntos de integración `/graphql` (CAT-S1):
 * - `listProducts`: reemplazar por query `catalogParts` (incluyendo `category`,
 *   `compatibilityScope`, `technicalSource`, `verifiedBy`, `pricingMode`,
 *   `bandMinPercent` y `bandMaxPercent`).
 * - `createProduct`: reemplazar por mutation `createCatalogPart(input: CreateCatalogPartInput!)`
 *   con `publicId` UUIDv7 generado en cliente como clave de idempotencia.
 * - `updateProduct`: reemplazar por mutation `updateCatalogPart(id: UUID!, input: UpdateCatalogPartInput!)`
 *   registrando el usuario verificador y trazabilidad en `AuditLog`.
 */
export function createLocalCatalogService(
  handlers: LocalCatalogServiceHandlers,
): CatalogServicePort {
  return {
    async listProducts() {
      // TODO(CAT-S1): Conectar con query GraphQL `catalogParts` en `/graphql`.
      return handlers.getProducts()
    },

    async createProduct(product) {
      // TODO(CAT-S1): Conectar con mutation GraphQL `createCatalogPart` en `/graphql`.
      handlers.upsertProduct(product, false)
      return product
    },

    async updateProduct(product) {
      // TODO(CAT-S1): Conectar con mutation GraphQL `updateCatalogPart` en `/graphql`.
      handlers.upsertProduct(product, true)
      return product
    },
  }
}
