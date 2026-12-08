import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  DEFAULT_GRAPHQL_URL,
  GraphqlClientError,
  getGraphqlUrl,
  graphqlRequest,
} from './graphql-client'
import {
  mapCatalogProductToCatalogPart,
  mapGqlAvailability,
  mapPublicProductToCatalogPart,
  type GqlCatalogProduct,
  type GqlPublicProduct,
} from './stock-api'

describe('graphql-client y stock-api', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('getGraphqlUrl devuelve el endpoint remoto configurado por defecto', () => {
    expect(getGraphqlUrl()).toBe(DEFAULT_GRAPHQL_URL)
  })

  test('graphqlRequest propaga errores estructurados ÁREA-NNN desde GraphQL', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          errors: [
            {
              message: 'El código es obligatorio',
              extensions: {
                code: 'VAL-001',
                details: { field: 'code', reason: 'REQUIRED' },
                traceId: 'trace-123',
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await expect(
      graphqlRequest('{ searchByCode(code: "") { total } }'),
    ).rejects.toMatchObject({
      name: 'GraphqlClientError',
      code: 'VAL-001',
      traceId: 'trace-123',
    })
  })

  test('graphqlRequest lanza GraphqlClientError ante fallo HTTP', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Service Unavailable', { status: 503 }),
    )

    await expect(graphqlRequest('{ vehicleBrands { id } }')).rejects.toBeInstanceOf(
      GraphqlClientError,
    )
  })

  test('mapPublicProductToCatalogPart mapea disponibilidad, precio bimonetario, quoteRequired y fuentes (RN-02/RN-19)', () => {
    const productWithPrice: GqlPublicProduct = {
      id: '019378b0-0001-7000-8000-000000000101',
      oemCode: '04465-02220',
      name: 'Pastillas de freno delanteras',
      manufacturerBrand: 'Akebono',
      description: 'Compuesto cerámico',
      category: { name: 'Frenos', slug: 'frenos' },
      alternateCodes: ['D1210-8330'],
      technicalSpecs: { diametro_mm: '255' },
      availability: 'AVAILABLE',
      price: {
        usd: '28.50',
        ves: '26463.54',
        rateDate: '2026-11-30T12:00:00Z',
        quoteRequired: false,
      },
      equivalents: [],
      compatibility: {
        level: 'VEHICLE',
        determinantValue: 'Delantero',
        sources: [{ title: 'Catálogo Akebono', version: 'v2026.1' }],
      },
    }

    const mapped = mapPublicProductToCatalogPart(productWithPrice, 'Posición')
    expect(mapped.availability).toBe('DISPONIBLE')
    expect(mapped.priceUsd).toBe('28.50')
    expect(mapped.priceVes).toBe('26463.54')
    expect(mapped.determinantVariableName).toBe('Posición')
    expect(mapped.determinantVariableValue).toBe('Delantero')
    expect(mapped.source.title).toBe('Catálogo Akebono')

    const productWithoutPrice: GqlPublicProduct = {
      ...productWithPrice,
      availability: 'OUT_OF_STOCK',
      price: { usd: null, ves: null, rateDate: null, quoteRequired: true },
    }
    const mappedQuote = mapPublicProductToCatalogPart(productWithoutPrice)
    expect(mappedQuote.availability).toBe('AGOTADO')
    expect(mappedQuote.priceUsd).toBeNull()
    expect(mappedQuote.quoteRequired).toBe(true)
  })

  test('mapCatalogProductToCatalogPart deriva estado de disponibilidad sin exponer cantidad exacta (RN-19)', () => {
    const catalogProduct: GqlCatalogProduct = {
      publicId: '019378b0-0002-7000-8000-000000000102',
      oemCode: '90915-YZZF2',
      name: 'Filtro de aceite sellado',
      description: null,
      manufacturerBrand: 'Denso',
      fitmentType: 'SPECIFIC',
      priceUsd: '8.75',
      qtyAvailable: '12.000',
      technicalSpecs: null,
      category: {
        id: '1',
        name: 'Filtración',
        slug: 'filtracion',
        determinantVariableName: null,
      },
      productAlternateCodes: [{ alternateCode: 'PH4967' }],
    }

    const mapped = mapCatalogProductToCatalogPart(catalogProduct)
    expect(mapped.availability).toBe('DISPONIBLE')
    expect(mapped.priceUsd).toBe('8.75')
    expect(mapped.alternateCodes).toEqual(['PH4967'])
    expect(mapGqlAvailability('OUT_OF_STOCK')).toBe('AGOTADO')
  })
})
