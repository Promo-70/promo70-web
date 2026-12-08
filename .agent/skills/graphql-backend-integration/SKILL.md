---
name: graphql-backend-integration
description: Guía permanente para conectar promo70-web con la API GraphQL de promo70-backend (https://promo70api.amoreno.online/graphql) usando fetch tipado en TypeScript estricto, cubriendo Auth, Catálogo, Compatibilidades, Fuentes Técnicas, Vehículos, Motorizaciones y manejo de errores PL-04.
---

# Integración GraphQL con `promo70-backend`

Esta skill documenta el contrato real verificado en `promo70-backend` (`schema.gql`, resolvers NestJS y colección Bruno en `docs/bruno/`) para implementar servicios en `promo70-web` sin dependencias innecesarias y cumpliendo `AGENTS.md` (`strict: true`, `noImplicitAny: true`, sin `any`).

---

## 1. URL base, variables de entorno y headers

- **Variable de entorno:** `VITE_API_URL` (en `.env.local` / Coolify).
- **Valor por defecto / remoto desplegado:** `https://promo70api.amoreno.online`
- **Endpoint único GraphQL:** `POST ${import.meta.env.VITE_API_URL}/graphql` (en desarrollo local proxeado por `vite.config.ts` vía `/graphql` para evitar bloqueos CORS).
- **Healthcheck:** `GET /health` (proxeado en dev, `${VITE_API_URL}/health` en producción).
- **Headers estándar:**
  - `Content-Type: application/json`
  - `x-lang: es` (resuelve mensajes localizados en español en el backend)
  - `Authorization: Bearer ${accessToken}` (obligatorio en mutaciones que registran autor/verificador con `requireAuthor`, como `createProductAlternateCode`, `createProductEquivalence`, `createProductCompatibility`, `updateProductCompatibility`, `createPriceList`, `createPriceListRule`)

### Escalares obligatorios (`BigInt`, `Decimal`, `DateTime`, `JSON`)
- `BigInt`: IDs internos enviados y recibidos como `string` (ej. `"12"`).
- `Decimal`: montos y cantidades enviados y recibidos como `string` (ej. `"25.50"`). Nunca operar como `number` sin redondeo controlado.
- `DateTime`: ISO 8601 UTC.
- `JSON`: objeto clave-valor (`Record<string, unknown>`) para `technicalSpecs`.

---

## 2. Estándar de cliente `fetch` tipado en TypeScript

No instalar Apollo Client ni dependencias adicionales si basta un cliente `fetch` tipado (ejemplo base para `src/common/services/graphql-client.ts`):

```ts
export interface GraphQLErrorExtensions {
  code?: string
  details?: {
    field?: string
    reason?: 'REQUIRED' | 'INVALID' | string
    [key: string]: unknown
  }
  traceId?: string
}

export interface GraphQLFormattedError {
  message: string
  extensions?: GraphQLErrorExtensions
}

export interface GraphQLResponse<TData> {
  data?: TData
  errors?: ReadonlyArray<GraphQLFormattedError>
}

export class GraphQLRequestError extends Error {
  readonly code: string
  readonly details?: GraphQLErrorExtensions['details']
  readonly traceId?: string

  constructor(error: GraphQLFormattedError) {
    super(error.message)
    this.name = 'GraphQLRequestError'
    this.code = error.extensions?.code ?? 'API-500'
    this.details = error.extensions?.details
    this.traceId = error.extensions?.traceId
  }
}

export async function graphqlRequest<
  TData,
  TVariables extends Record<string, unknown> = Record<string, never>,
>(
  query: string,
  variables?: TVariables,
  options?: { accessToken?: string | null; signal?: AbortSignal },
): Promise<TData> {
  const baseUrl = (
    import.meta.env.VITE_API_URL || 'https://promo70api.amoreno.online'
  ).replace(/\/+$/, '')

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-lang': 'es',
  }
  if (options?.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`
  }

  const response = await fetch(`${baseUrl}/graphql`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
    signal: options?.signal,
  })

  if (!response.ok) {
    throw new GraphQLRequestError({
      message: `Error de comunicación con el servidor (${response.status}).`,
      extensions: { code: `HTTP-${response.status}` },
    })
  }

  const payload = (await response.json()) as GraphQLResponse<TData>
  if (payload.errors && payload.errors.length > 0) {
    throw new GraphQLRequestError(payload.errors[0])
  }
  if (!payload.data) {
    throw new GraphQLRequestError({
      message: 'La respuesta del servidor no incluyó datos.',
      extensions: { code: 'API-EMPTY' },
    })
  }
  return payload.data
}
```

---

## 3. Operaciones GraphQL de `promo70-backend`

### 3.1 Autenticación (`AuthResolver`)
- **Mutation `login(input: LoginInput!)`** (`{ login: string; password: string }`):
  Retorna `{ accessToken, expiresIn, user { id username email fullName emailVerified roles } }`.
- **Query `me`**: requiere `Authorization: Bearer <accessToken>`.

### 3.2 Categorías (`CatalogResolver`)
- **Queries:**
  - `productCategories(filter: ProductCategoryFilter, skip: Int, take: Int): [ProductCategory!]!`
  - `productCategoriesCount(filter: ProductCategoryFilter): Int!`
  - `productCategory(id: BigInt!): ProductCategory`
- **`ProductCategoryFilter`:** `{ parentId?: string; rootsOnly?: boolean; isActive?: boolean; search?: string }`
- **Campos de `ProductCategory`:** `id`, `publicId`, `name`, `slug`, `parentId`, `sortOrder`, `warrantyCoverageDays`, `determinantVariableName`, `isActive`.
- **Mutations:** `createProductCategory(data: ProductCategoryCreateInput!)`, `updateProductCategory(id: BigInt!, data: ProductCategoryUpdateInput!)`, `deleteProductCategory(id: BigInt!)`.

### 3.3 Productos (`CatalogResolver`)
- **Queries:**
  - `products(filter: ProductFilter, skip: Int, take: Int): [Product!]!`
  - `productsCount(filter: ProductFilter): Int!`
  - `product(id: BigInt!): Product`
- **`ProductFilter`:** `{ categoryId?: string; isActive?: boolean; fitmentType?: 'SPECIFIC' | 'UNIVERSAL'; search?: string }`
- **Campos principales de `Product`:**
  - `id`, `publicId`, `categoryId`, `unitMeasureId`, `taxId`
  - `oemCode`, `internalSku`, `name`, `description`, `manufacturerBrand`
  - `fitmentType` (`'SPECIFIC' | 'UNIVERSAL'`)
  - `technicalSpecs` (`JSON`)
  - `priceUsd`, `costUsd` (`Decimal` como `string`)
  - `qtyAvailable`, `qtyReserved`, `qtyDamaged`, `qtyInCustody` (`Decimal` como `string`)
  - `isActive`
  - Relaciones: `category { id name slug determinantVariableName }`, `unitMeasure { id code name }`, `productAlternateCodes`, `productCompatibilities`, `productEquivalencesAsProduct`, `productEquivalencesAsEquivalentProduct`
- **Mutations:**
  - `createProduct(data: ProductCreateInput!): Product!`
  - `updateProduct(id: BigInt!, data: ProductUpdateInput!): Product!`
  - `deleteProduct(id: BigInt!): Product!`
- **`ProductCreateInput` / `ProductUpdateInput`:**
  `{ categoryId?: string; unitMeasureId?: string; taxId?: string | null; oemCode?: string; internalSku?: string; name?: string; description?: string | null; manufacturerBrand?: string; fitmentType?: 'SPECIFIC' | 'UNIVERSAL'; technicalSpecs?: Record<string, unknown> | null; priceUsd?: string; costUsd?: string; isActive?: boolean }`

> **Regla de negocio clave (`schema.gql`):** Un producto `SPECIFIC` sin filas en `productCompatibilities` equivale a "pendiente de cargar compatibilidad" y **no** se muestra en búsquedas por vehículo. Un producto `UNIVERSAL` sí aparece en búsquedas de su categoría sin filas de compatibilidad. Si un producto tiene compatibilidades cargadas, cambiar `fitmentType` a `UNIVERSAL` retorna `CONFLICT`.

### 3.4 Códigos alternos, Equivalencias y Compatibilidades (`CatalogResolver`)
- **Códigos alternos:**
  - `productAlternateCodes(productId: BigInt!): [ProductAlternateCode!]!`
  - `createProductAlternateCode(data: ProductAlternateCodeCreateInput!)` *(requiere Bearer)*: `{ productId, alternateCode, brandReference, technicalSourceId }` (el código se guarda en mayúsculas y debe diferir del `oemCode` del producto ignorando espacios y guiones).
  - `updateProductAlternateCode(id: BigInt!, data: ProductAlternateCodeUpdateInput!)`, `deleteProductAlternateCode(id: BigInt!)`.
- **Equivalencias:**
  - `productEquivalences(productId: BigInt!): [ProductEquivalence!]!`
  - `createProductEquivalence(data: ProductEquivalenceCreateInput!)` *(requiere Bearer)*: `{ productId, equivalentProductId, technicalSourceId, notes?, isBidirectional? }`. En `Product` se consultan como `productEquivalencesAsProduct` y `productEquivalencesAsEquivalentProduct`.
- **Compatibilidades:**
  - `productCompatibilities(productId: BigInt!, skip?: Int, take?: Int): [ProductCompatibility!]!`
  - Campos: `id`, `publicId`, `productId`, `carId`, `engineId`, `technicalSourceId`, `determinantVariableValue`, `notes`, `verifiedBy`, `verifiedByUser { id fullName email }`, `technicalSource { id title sourceType }`, `car`, `engine`
  - `createProductCompatibility(data: ProductCompatibilityCreateInput!)` *(requiere Bearer)*: `{ productId, carId?, engineId?, technicalSourceId, determinantVariableValue?, notes? }` (enviar exactamente uno de `carId` o `engineId`; `determinantVariableValue` es obligatorio si la categoría define `determinantVariableName`).
  - `updateProductCompatibility(id: BigInt!, data: ProductCompatibilityUpdateInput!)` *(requiere Bearer)*: `{ technicalSourceId?, determinantVariableValue?, notes? }`.
  - `deleteProductCompatibility(id: BigInt!)`.

### 3.5 Fuentes Técnicas, Unidades, Vehículos y Motorizaciones
- **Fuentes Técnicas (`TechnicalSourceResolver`):**
  - `technicalSources(where?: TechnicalSourceWhereInput, skip?: Int, take?: Int): [TechnicalSource!]!`
  - Campos: `id`, `publicId`, `title`, `sourceType` (`SUPPLIER_CATALOG` | `OEM_MANUAL` | `INTERNAL_VERIFIED_CASE`), `isActive`, `controlQueriesPassed`, `fileUrl`, `publishedAt`.
- **Unidades de medida (`UnitMeasureResolver`):**
  - `unitMeasures(where?: UnitMeasureWhereInput, skip?: Int, take?: Int): [UnitMeasure!]!` (`id`, `code`, `name`).
- **Vehículos y Motorizaciones (`StockResolver` y resolvers CRUD):**
  - Selectores públicos (`StockResolver`):
    - `vehicleBrands: [VehicleOption!]!` (`id`, `name`)
    - `vehicleModels(brandId?: BigInt): [VehicleOption!]!` (`id`, `name`)
    - `vehicleYears(modelId?: BigInt): [Int!]!`
    - `searchByCode(code: String): ProductSearchResult!`
    - `searchByVehicle(input: VehicleSearchInput!): VehicleSearchResult!` (unión `ProductSearchResult | VariantRequired`)
  - Listados CRUD completos para administración:
    - `cars(where?: CarWhereInput, skip?: Int, take?: Int): [Car!]!` (`id`, `carModelId`, `engineId`, `yearFrom`, `yearTo`, `versionTrim`, `transmission`, `carModel { id name carBrand { id name } }`, `engine { id code displacementL fuelType }`)
    - `engines(where?: EngineWhereInput, skip?: Int, take?: Int): [Engine!]!` (`id`, `code`, `displacementL`, `cylinders`, `fuelType`, `aspiration`, `valveTrain`, `manufacturer`)

### 3.6 Listas de Precios (`PriceListResolver`)
- `priceLists(filter?: PriceListFilter, skip?: Int, take?: Int): [PriceList!]!`
- `priceListRules(priceListId: BigInt!, filter?: PriceListRuleFilter, skip?: Int, take?: Int): [PriceListRule!]!`
- `createPriceList(data: PriceListCreateInput!)` *(requiere Bearer)*
- `createPriceListRule(data: PriceListRuleCreateInput!)` *(requiere Bearer)*: `{ priceListId, productId?, productCategoryId?, minQty?, fixedPriceUsd?, adjustmentPct? }`

---

## 4. Manejo homogéneo de errores (`PL-04`) hacia `HomologatedErrorAlert`

El backend retorna errores en HTTP 200 dentro de `errors[]` siguiendo el contrato `PL-04`:

```json
{
  "message": "Este campo es obligatorio.",
  "extensions": {
    "code": "VAL-001",
    "details": { "field": "brandId", "reason": "REQUIRED" },
    "traceId": "0b6c2a1e-..."
  }
}
```

### Mapeo a `AppError` para `HomologatedErrorAlert`
Al capturar `GraphQLRequestError`, convertirlo a `AppError` (`src/common/types/operational.ts`) sin exponer códigos técnicos crudos en la interfaz (según la regla vigente de `HomologatedErrorAlert`):

- `VAL-001` (`REQUIRED` / `INVALID`): título `"Datos incompletos o inválidos"`, mensaje traducido del backend (`error.message`) + referencia al campo (`details.field` si aplica), `severity: 'warning'`.
- `CONFLICT`: título `"Conflicto de registro"`, `message: error.message`, `severity: 'warning'`.
- `UNAUTHENTICATED` / `FORBIDDEN` / `AUTH-403`: título `"Sesión o permisos requeridos"`, `message: error.message`, `severity: 'error'`.
- `NOT_FOUND`: título `"Registro no encontrado"`, `message: error.message`, `severity: 'warning'`.
- Cualquier otro error / red: título `"No se pudo completar la operación"`, `message: error.message`, `severity: 'error'`.
- Registrar `error.traceId` en consola/telemetría para soporte sin saturar el texto principal del operador.
