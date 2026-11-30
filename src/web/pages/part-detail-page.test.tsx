import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, test } from 'vitest'
import { AppRoutes } from '../../App'
import { ClientSessionProvider } from '../context/client-session-context'

function renderAt(initialRoute: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <ClientSessionProvider initialSession={null}>
        <MemoryRouter initialEntries={[initialRoute]}>
          <AppRoutes />
        </MemoryRouter>
      </ClientSessionProvider>
    </QueryClientProvider>,
  )
}

describe('PartDetailPage (Ficha del repuesto y Solicitud de cotización)', () => {
  test('muestra la ficha completa del repuesto y permite generar una cotización simulada', () => {
    renderAt('/catalogo/TY-PF-1601')

    expect(
      screen.getByRole('heading', {
        name: /juego de pastillas de freno delanteras cerámicas/i,
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('04465-02220')).toBeInTheDocument()
    expect(screen.getByText(/Toyota Corolla 2015/i)).toBeInTheDocument()
    expect(
      screen.getByText(/Catálogo Oficial Akebono Latinoamérica/i),
    ).toBeInTheDocument()

    // Abrir el formulario de cotización en línea
    fireEvent.click(
      screen.getByRole('button', { name: /solicitar cotización/i }),
    )

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: 'Alondra León' },
    })
    fireEvent.change(screen.getByLabelText(/teléfono \/ whatsapp/i), {
      target: { value: '0414-5550199' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: /generar solicitud de cotización/i }),
    )

    const confirmation = screen.getByRole('status', {
      name: /confirmación de cotización/i,
    })
    expect(confirmation).toBeInTheDocument()
    expect(confirmation).toHaveTextContent(/COT-2026-\d{4}/)
    expect(confirmation).toHaveTextContent('Alondra León')
    expect(
      screen.getByRole('link', { name: /enviar por whatsapp/i }),
    ).toHaveAttribute('href', expect.stringContaining('wa.me'))
  })

  test('abre el formulario de cotización automáticamente cuando la ruta incluye ?cotizar=1', () => {
    renderAt('/catalogo/TY-BO-2004?cotizar=1')

    expect(
      screen.getByRole('form', {
        name: /formulario de solicitud de cotización/i,
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: /solicitar cotización para TY-BO-2004/i,
      }),
    ).toBeInTheDocument()
  })
})
