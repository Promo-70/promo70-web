import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ClientSessionProvider } from '../context/client-session-context'
import { CatalogPage } from './catalog-page'

function createJsonResponse(data: unknown): Response {
  return new Response(JSON.stringify({ data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

const MOCK_GQL_CATEGORIES = [
  {
    id: '8',
    name: 'Frenos',
    slug: 'frenos',
    sortOrder: 1,
    warrantyCoverageDays: 30,
    determinantVariableName: 'Posición',
    isActive: true,
    parentId: null,
  },
  {
    id: '1',
    name: 'Motor',
    slug: 'motor',
    sortOrder: 2,
    warrantyCoverageDays: 30,
    determinantVariableName: null,
    isActive: true,
    parentId: null,
  },
]

const MOCK_GQL_PRODUCTS = [
  {
    publicId: '019378b0-0001-7000-8000-000000000101',
    oemCode: 'TY-PF-1601',
    name: 'Juego de pastillas de freno delanteras cerámicas',
    description: 'Pastillas cerámicas de bajo polvo.',
    manufacturerBrand: 'Akebono',
    fitmentType: 'SPECIFIC',
    priceUsd: '28.50',
    qtyAvailable: '10',
    technicalSpecs: null,
    category: {
      id: '9',
      name: 'Pastillas de freno',
      slug: 'frenos/pastillas',
      determinantVariableName: 'Posición',
    },
    productAlternateCodes: [{ alternateCode: '04465-02220' }],
  },
]

const PART_16_PASTILLAS = {
  id: '019378b0-0001-7000-8000-000000000101',
  oemCode: 'TY-PF-1601',
  name: 'Juego de pastillas de freno delanteras cerámicas',
  manufacturerBrand: 'Akebono',
  description: 'Pastillas cerámicas para eje delantero.',
  category: { name: 'Frenos', slug: 'frenos/pastillas' },
  alternateCodes: ['04465-02220'],
  technicalSpecs: null,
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
    determinantValue: '1.6L',
    sources: [{ title: 'Catálogo Oficial Akebono', version: 'v2026.1' }],
  },
}

const PART_16_FILTRO = {
  id: '019378b0-0002-7000-8000-000000000102',
  oemCode: 'TY-FA-1602',
  name: 'Filtro de aceite sellado',
  manufacturerBrand: 'Denso',
  description: 'Elemento filtrante sintético.',
  category: { name: 'Motor', slug: 'motor/filtros/filtro-de-aceite' },
  alternateCodes: ['90915-YZZF2'],
  technicalSpecs: null,
  availability: 'AVAILABLE',
  price: {
    usd: '8.75',
    ves: '8124.77',
    rateDate: '2026-11-30T12:00:00Z',
    quoteRequired: false,
  },
  equivalents: [],
  compatibility: {
    level: 'VEHICLE',
    determinantValue: '1.6L',
    sources: [{ title: 'Catálogo Denso', version: 'v2026.1' }],
  },
}

const PART_20_PASTILLAS = {
  id: '019378b0-0003-7000-8000-000000000103',
  oemCode: 'TY-PF-2001',
  name: 'Juego de pastillas de freno 2.0L',
  manufacturerBrand: 'Akebono',
  description: 'Pastillas cerámicas 2.0L.',
  category: { name: 'Frenos', slug: 'frenos/pastillas' },
  alternateCodes: [],
  technicalSpecs: null,
  availability: 'AVAILABLE',
  price: {
    usd: '34.00',
    ves: '31570.54',
    rateDate: '2026-11-30T12:00:00Z',
    quoteRequired: false,
  },
  equivalents: [],
  compatibility: {
    level: 'VEHICLE',
    determinantValue: '2.0L',
    sources: [{ title: 'Catálogo Oficial Akebono', version: 'v2026.1' }],
  },
}

const PART_20_BOBINA_SIN_PRECIO = {
  id: '019378b0-0004-7000-8000-000000000104',
  oemCode: 'TY-BO-2004',
  name: 'Bobina de encendido 2.0L',
  manufacturerBrand: 'Denso',
  description: 'Bobina independiente para Corolla 2.0L.',
  category: { name: 'Motor', slug: 'motor/encendido' },
  alternateCodes: [],
  technicalSpecs: null,
  availability: 'AVAILABLE',
  price: {
    usd: null,
    ves: null,
    rateDate: null,
    quoteRequired: true,
  },
  equivalents: [],
  compatibility: {
    level: 'VEHICLE',
    determinantValue: '2.0L',
    sources: [{ title: 'Catálogo Denso', version: 'v2026.1' }],
  },
}

function setupGraphqlFetchMock() {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as {
      query?: string
      variables?: Record<string, unknown>
    }
    const query = body.query ?? ''
    const vars = body.variables ?? {}

    if (query.includes('productCategories')) {
      return createJsonResponse({ productCategories: MOCK_GQL_CATEGORIES })
    }
    if (query.includes('vehicleBrands')) {
      return createJsonResponse({
        vehicleBrands: [{ id: '1', name: 'Toyota' }],
      })
    }
    if (query.includes('vehicleModels')) {
      return createJsonResponse({
        vehicleModels: [{ id: '10', name: 'Corolla' }],
      })
    }
    if (query.includes('vehicleYears')) {
      return createJsonResponse({
        vehicleYears: [2015],
      })
    }
    if (query.includes('searchByVehicle')) {
      const input = (vars.input ?? {}) as { carId?: string }
      if (!input.carId) {
        return createJsonResponse({
          searchByVehicle: {
            __typename: 'VariantRequired',
            kind: 'VEHICLE',
            field: 'carId',
            variable: 'Motorización',
            options: [
              { value: '101', label: '1.6L' },
              { value: '102', label: '2.0L' },
            ],
          },
        })
      }
      if (input.carId === '101') {
        return createJsonResponse({
          searchByVehicle: {
            __typename: 'ProductSearchResult',
            total: 2,
            emptyMessage: null,
            items: [PART_16_PASTILLAS, PART_16_FILTRO],
          },
        })
      }
      return createJsonResponse({
        searchByVehicle: {
          __typename: 'ProductSearchResult',
          total: 2,
          emptyMessage: null,
          items: [PART_20_PASTILLAS, PART_20_BOBINA_SIN_PRECIO],
        },
      })
    }
    if (query.includes('searchByCode')) {
      const code = String(vars.code ?? '').replace(/[\s-]/g, '').toUpperCase()
      if (code === '0446502220' || code === 'TYPF1601') {
        return createJsonResponse({
          searchByCode: {
            total: 1,
            emptyMessage: null,
            items: [PART_16_PASTILLAS],
          },
        })
      }
      return createJsonResponse({
        searchByCode: {
          total: 0,
          emptyMessage: {
            code: 'search.empty',
            text: 'No encontramos repuestos que coincidan con tu búsqueda.',
          },
          items: [],
        },
      })
    }
    if (query.includes('products(')) {
      const filter = (vars.filter ?? {}) as { search?: string }
      if (filter.search) {
        return createJsonResponse({ products: [] })
      }
      return createJsonResponse({ products: MOCK_GQL_PRODUCTS })
    }

    return createJsonResponse({})
  })
}

function renderCatalog() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <ClientSessionProvider>
        <MemoryRouter>
          <CatalogPage />
        </MemoryRouter>
      </ClientSessionProvider>
    </QueryClientProvider>,
  )
}

describe('CatalogPage (UI-WEB-001, UT-WEB-003 y SE-01 GraphQL)', () => {
  beforeEach(() => {
    setupGraphqlFetchMock()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('UT-WEB-003: exige la variable técnica determinante (VariantRequired) y deshabilita la consulta hasta elegirla', async () => {
    renderCatalog()

    const brandSelect = await screen.findByLabelText(/marca/i)
    await waitFor(() => {
      expect(within(brandSelect).getByText('Toyota')).toBeInTheDocument()
    })
    fireEvent.change(brandSelect, { target: { value: '1' } })

    const modelSelect = screen.getByLabelText(/modelo/i)
    await waitFor(() => {
      expect(within(modelSelect).getByText('Corolla')).toBeInTheDocument()
    })
    fireEvent.change(modelSelect, { target: { value: '10' } })

    const yearSelect = screen.getByLabelText(/año/i)
    await waitFor(() => {
      expect(within(yearSelect).getByText('2015')).toBeInTheDocument()
    })
    fireEvent.change(yearSelect, { target: { value: '2015' } })

    const submitButton = screen.getByRole('button', {
      name: /consultar repuestos compatibles/i,
    })
    expect(submitButton).toBeDisabled()

    const variantSelect = await screen.findByLabelText(/motorización/i)
    expect(variantSelect).toBeInTheDocument()

    // Elegir 1.6L habilita el botón y devuelve solo piezas de 1.6L
    fireEvent.change(variantSelect, { target: { value: '101' } })
    await waitFor(() => {
      expect(submitButton).toBeEnabled()
    })
    fireEvent.click(submitButton)

    const results16 = within(
      await screen.findByLabelText('Resultados del catálogo'),
    )
    expect(results16.getByText(/TY-PF-1601/)).toBeInTheDocument()
    expect(results16.getByText(/TY-FA-1602/)).toBeInTheDocument()
    expect(results16.queryByText(/TY-PF-2001/)).not.toBeInTheDocument()

    // Cambiar motorización a 2.0L muestra solo piezas 2.0L, incluyendo «Solicitar cotización»
    fireEvent.click(screen.getByRole('button', { name: /cambiar/i }))
    const variantSelect2 = await screen.findByLabelText(/motorización/i)
    fireEvent.change(variantSelect2, { target: { value: '102' } })
    await waitFor(() => {
      expect(submitButton).toBeEnabled()
    })
    fireEvent.click(submitButton)

    const results20 = within(
      await screen.findByLabelText('Resultados del catálogo'),
    )
    expect(results20.getByText(/TY-PF-2001/)).toBeInTheDocument()
    expect(results20.getByText(/TY-BO-2004/)).toBeInTheDocument()
    expect(results20.getByText('Solicitar cotización')).toBeInTheDocument()
    expect(results20.queryByText(/TY-PF-1601/)).not.toBeInTheDocument()
  })

  test('permite buscar por código alterno normalizado y muestra estado sin resultado sin error', async () => {
    renderCatalog()

    fireEvent.click(
      screen.getByRole('tab', { name: /buscar por código o nombre/i }),
    )

    const input = screen.getByPlaceholderText(/04465-02220/i)
    fireEvent.change(input, { target: { value: '0446502220' } })
    fireEvent.click(screen.getByRole('button', { name: /^buscar$/i }))

    const results = within(
      await screen.findByLabelText('Resultados del catálogo'),
    )
    expect(results.getByText(/TY-PF-1601/)).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'NO-EXISTE-999' } })
    fireEvent.click(screen.getByRole('button', { name: /^buscar$/i }))

    expect(
      await screen.findByText(/no encontramos repuestos que coincidan/i),
    ).toBeInTheDocument()
  })
})
