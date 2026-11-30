import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, test } from 'vitest'
import { AppRoutes } from './App'
import { ClientSessionProvider } from './web/context/client-session-context'

function renderWithRoute(initialRoute: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={client}>
      <ClientSessionProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <AppRoutes />
        </MemoryRouter>
      </ClientSessionProvider>
    </QueryClientProvider>,
  )
}

describe('Plataforma Web Cliente Karsys', () => {
  test('renderiza el inicio de Karsys con tasa BCV y accesos públicos', () => {
    renderWithRoute('/')

    expect(
      screen.getByRole('heading', {
        name: /encuentra el repuesto exacto para tu vehículo en karsys/i,
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/tasa bcv: bs\. 36,50 \/ usd/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /explorar catálogo/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /consultar al asistente ia/i }),
    ).toBeInTheDocument()
  })

  test('redirige a iniciar sesión cuando un visitante intenta entrar a una ruta privada', () => {
    renderWithRoute('/mis-pedidos')

    expect(
      screen.getByRole('heading', { name: /iniciar sesión en karsys/i }),
    ).toBeInTheDocument()
  })
})
