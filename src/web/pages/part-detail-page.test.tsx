import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { AppRoutes } from '../../App'
import { MOCK_CATALOG_PARTS } from '../../shared/data/mock-catalog'
import type { ClientSession } from '../../shared/types/domain'
import { ClientSessionProvider } from '../context/client-session-context'
import type { CartItem } from '../context/use-client-session'

const DEMO_SESSION: ClientSession = {
  publicId: '019378a0-0001-7000-8000-000000000001',
  fullName: 'Alondra León',
  email: 'alondra.leon@gmail.com',
  role: 'CLIENTE',
  hasCreditAccount: true,
  contactPermission: false,
}

function createJsonResponse(data: unknown): Response {
  return new Response(JSON.stringify({ data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

function setupPartDetailFetchMock() {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as {
      query?: string
      variables?: Record<string, unknown>
    }
    const query = body.query ?? ''
    const vars = body.variables ?? {}

    if (query.includes('searchByCode')) {
      const code = String(vars.code ?? '').toUpperCase()
      if (code === 'TY-PF-1601') {
        return createJsonResponse({
          searchByCode: {
            total: 1,
            emptyMessage: null,
            items: [
              {
                id: '019378b0-0001-7000-8000-000000000101',
                oemCode: 'TY-PF-1601',
                name: 'Juego de pastillas de freno delanteras cerámicas',
                manufacturerBrand: 'Akebono',
                description: 'Pastillas cerámicas de bajo polvo.',
                category: { name: 'Frenos', slug: 'frenos/pastillas' },
                alternateCodes: ['04465-02220'],
                technicalSpecs: { disco: '255 mm' },
                availability: 'AVAILABLE',
                price: {
                  usd: '28.50',
                  ves: '26463.54',
                  rateDate: '2026-11-30T12:00:00Z',
                  quoteRequired: false,
                },
                equivalents: [],
              },
            ],
          },
        })
      }

      if (code === 'TY-BO-2004') {
        return createJsonResponse({
          searchByCode: {
            total: 1,
            emptyMessage: null,
            items: [
              {
                id: '019378b0-0004-7000-8000-000000000104',
                oemCode: 'TY-BO-2004',
                name: 'Bobina de encendido independiente',
                manufacturerBrand: 'Denso',
                description: 'Bobina para Corolla 2.0L.',
                category: { name: 'Encendido', slug: 'motor/encendido' },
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
              },
            ],
          },
        })
      }
    }

    return createJsonResponse({
      searchByCode: { total: 0, emptyMessage: null, items: [] },
    })
  })
}

function renderAppAt(
  initialRoute: string,
  options?: { session?: ClientSession | null; cartItems?: CartItem[] },
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <ClientSessionProvider
        initialSession={options?.session ?? null}
        initialCartItems={options?.cartItems ?? []}
      >
        <MemoryRouter initialEntries={[initialRoute]}>
          <AppRoutes />
        </MemoryRouter>
      </ClientSessionProvider>
    </QueryClientProvider>,
  )
}

describe('Flujos de ficha, cotización desde carrito y repuesto sin precio', () => {
  beforeEach(() => {
    setupPartDetailFetchMock()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('Recorrido 1: ficha con precio muestra solo Agregar al carrito (sin formulario de cotización) y pedido directo reconfirma cambios de tasa', async () => {
    const first = renderAppAt('/catalogo/TY-PF-1601')

    expect(
      await screen.findByRole('heading', {
        name: /juego de pastillas de freno delanteras cerámicas/i,
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /agregar al carrito/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /solicitar cotización/i }),
    ).not.toBeInTheDocument()
    first.unmount()

    renderAppAt('/carrito', {
      session: DEMO_SESSION,
      cartItems: [
        { part: MOCK_CATALOG_PARTS[0], quantity: 1 },
        { part: MOCK_CATALOG_PARTS[1], quantity: 1 },
      ],
    })

    expect(
      screen.getByRole('button', { name: /^hacer pedido$/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /cotizar estos repuestos/i }),
    ).toBeInTheDocument()

    // Simular actualización de tasa BCV antes de confirmar
    fireEvent.click(
      screen.getByRole('button', {
        name: /simular cambio de tasa bcv antes de confirmar/i,
      }),
    )

    expect(
      screen.getByText(/el total vigente cambió por actualización de tasa bcv/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /confirmar pedido/i }),
    ).toBeDisabled()

    fireEvent.click(
      screen.getByRole('button', { name: /confirmar nuevo total vigente/i }),
    )
    expect(
      screen.getByRole('button', { name: /confirmar pedido/i }),
    ).toBeEnabled()
  })

  test('Recorrido 2: cotizar dos repuestos desde el carrito (12 h) y convertir a pedido conservando precio y tasa', () => {
    renderAppAt('/carrito', {
      session: DEMO_SESSION,
      cartItems: [
        { part: MOCK_CATALOG_PARTS[0], quantity: 1 },
        { part: MOCK_CATALOG_PARTS[1], quantity: 1 },
      ],
    })

    fireEvent.click(
      screen.getByRole('button', { name: /cotizar estos repuestos/i }),
    )

    const quoteRegion = screen.getByRole('region', {
      name: /cotización de repuestos del carrito/i,
    })
    expect(quoteRegion).toBeInTheDocument()
    expect(quoteRegion).toHaveTextContent(/COT-2026-\d{4}/)
    expect(quoteRegion).toHaveTextContent(/vigente 12 horas/i)
    expect(quoteRegion).toHaveTextContent('TY-PF-1601')
    expect(quoteRegion).toHaveTextContent('TY-FA-1602')

    fireEvent.click(
      screen.getByRole('button', {
        name: /hacer pedido con esta cotización/i,
      }),
    )

    expect(
      screen.getByText(/precios y tasa congelados/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /confirmar pedido con cotización/i }),
    ).toBeInTheDocument()
  })

  test('Recorrido 3: bobina sin precio muestra Precio por confirmar y registra Solicitud recibida · pendiente de precio', async () => {
    renderAppAt('/catalogo/TY-BO-2004?cotizar=1')

    expect(
      (await screen.findAllByText(/precio por confirmar/i)).length,
    ).toBeGreaterThan(0)
    expect(
      screen.getByRole('form', {
        name: /formulario de solicitud de cotización/i,
      }),
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: 'Alondra León' },
    })
    fireEvent.change(screen.getByLabelText(/teléfono \/ whatsapp/i), {
      target: { value: '0414-5550199' },
    })
    fireEvent.change(screen.getByLabelText(/vehículo y año/i), {
      target: { value: 'Toyota Corolla 2015 2.0L' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: /generar solicitud de cotización/i }),
    )

    const status = screen.getByRole('status', {
      name: /confirmación de solicitud de cotización/i,
    })
    expect(status).toHaveTextContent(/solicitud recibida · pendiente de precio/i)
    expect(status).toHaveTextContent(
      /la vigencia comenzará cuando se emita la oferta formal/i,
    )
    expect(
      screen.getByRole('link', { name: /enviar por whatsapp/i }),
    ).toHaveAttribute('href', expect.stringContaining('wa.me'))
  })
})
