import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, test } from 'vitest'
import { AppRoutes } from '../../App'
import { MOCK_CATALOG_PARTS } from '../../shared/data/mock-catalog'
import type { ClientSession } from '../../shared/types/domain'
import { ClientSessionProvider } from '../context/client-session-context'

const AUTH_SESSION: ClientSession = {
  publicId: '019378a0-0001-7000-8000-000000000001',
  fullName: 'Carlos Mendoza',
  email: 'carlos.mendoza@ejemplo.com',
  role: 'CLIENTE',
  hasCreditAccount: true,
  contactPermission: false,
}

function renderPortalAt(initialRoute: string, withCart = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <ClientSessionProvider
        initialSession={AUTH_SESSION}
        initialVehicles={[]}
        initialCartItems={
          withCart ? [{ part: MOCK_CATALOG_PARTS[0], quantity: 2 }] : []
        }
      >
        <MemoryRouter initialEntries={[initialRoute]}>
          <AppRoutes />
        </MemoryRouter>
      </ClientSessionProvider>
    </QueryClientProvider>,
  )
}

describe('Portal Privado del Cliente (UT-WEB-001, UT-WEB-004, UI-WEB-004 a 009)', () => {
  test('UT-WEB-001 y UT-WEB-004: bloquea pedido con despacho sin dirección y rechaza comprobante PDF', () => {
    renderPortalAt('/carrito', true)

    fireEvent.click(screen.getByRole('button', { name: /confirmar pedido/i }))

    expect(
      screen.getByText(/ingresa la dirección de entrega/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/ingresa el nombre de la persona receptora/i),
    ).toBeInTheDocument()

    const pdfFile = new File(['pdf'], 'comprobante.pdf', {
      type: 'application/pdf',
    })
    fireEvent.change(screen.getByLabelText(/comprobante de pago/i), {
      target: { files: [pdfFile] },
    })

    expect(screen.getByText(/VAL-004/i)).toBeInTheDocument()
  })

  test('UI-WEB-005 y UI-WEB-006: cancela pedido no verificado con confirmación y bloquea garantía vencida', () => {
    renderPortalAt('/mis-pedidos')

    // Garantía vencida en ORD-2026-0104
    expect(screen.getByText(/SC-001/i)).toBeInTheDocument()

    // Cancelación del pedido no verificado ORD-2026-0101
    fireEvent.click(screen.getByRole('button', { name: /cancelar pedido/i }))
    expect(
      screen.getByRole('dialog', { name: /confirmar cancelación de pedido/i }),
    ).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: /confirmar cancelación/i }),
    )
    expect(
      screen.getByText(/pedido cancelado correctamente/i),
    ).toBeInTheDocument()
  })

  test('UI-WEB-007: reportar pago sobre crédito registra el pago sin reducir el saldo pendiente', () => {
    renderPortalAt('/estado-de-cuenta')

    const reportButtons = screen.getAllByRole('button', {
      name: /reportar pago/i,
    })
    fireEvent.click(reportButtons[0])

    fireEvent.change(screen.getByLabelText(/monto \(usd\)/i), {
      target: { value: '80.00' },
    })
    fireEvent.change(screen.getByLabelText(/número de referencia/i), {
      target: { value: '90817263' },
    })
    const validPng = new File(['img'], 'comprobante.png', {
      type: 'image/png',
    })
    fireEvent.change(screen.getByLabelText(/comprobante \(jpg o png/i), {
      target: { files: [validPng] },
    })
    fireEvent.click(screen.getByRole('button', { name: /enviar reporte/i }))

    expect(
      screen.getByText(/pago registrado en estado «reportado, pendiente de verificación»/i),
    ).toBeInTheDocument()
    // El saldo de USD 200,00 permanece intacto hasta verificación administrativa
    expect(screen.getByText('USD 200,00')).toBeInTheDocument()
  })

  test('UI-WEB-009: guarda vehículo con alias y confirma cambio de permiso de contacto con fecha/hora', () => {
    renderPortalAt('/mi-perfil')

    fireEvent.click(screen.getByRole('button', { name: /agregar vehículo/i }))
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }))

    expect(screen.getByText(/ingresa la marca del vehículo/i)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/marca/i), {
      target: { value: 'Toyota' },
    })
    fireEvent.change(screen.getByLabelText(/modelo/i), {
      target: { value: 'Corolla' },
    })
    fireEvent.change(screen.getByLabelText(/año/i), {
      target: { value: '2015' },
    })
    fireEvent.change(screen.getByLabelText(/motorización/i), {
      target: { value: '1.6L' },
    })
    fireEvent.change(screen.getByLabelText(/alias/i), {
      target: { value: 'Carro diario' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }))

    expect(screen.getByText('Carro diario')).toBeInTheDocument()

    const checkbox = screen.getByRole('checkbox')
    fireEvent.click(checkbox)
    expect(
      screen.getByText(/consentimiento de contacto comercial activado el/i),
    ).toBeInTheDocument()
  })
})
