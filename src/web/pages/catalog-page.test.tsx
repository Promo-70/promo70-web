import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, test } from 'vitest'
import { ClientSessionProvider } from '../context/client-session-context'
import { CatalogPage } from './catalog-page'

function renderCatalog() {
  return render(
    <ClientSessionProvider>
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    </ClientSessionProvider>,
  )
}

describe('CatalogPage (UI-WEB-001 y UT-WEB-003)', () => {
  test('UT-WEB-003: exige la variable técnica determinante y deshabilita la consulta hasta elegirla', () => {
    renderCatalog()

    fireEvent.change(screen.getByLabelText(/marca/i), {
      target: { value: 'Toyota' },
    })
    fireEvent.change(screen.getByLabelText(/modelo/i), {
      target: { value: 'Corolla' },
    })
    fireEvent.change(screen.getByLabelText(/año/i), {
      target: { value: '2015' },
    })

    const submitButton = screen.getByRole('button', {
      name: /consultar repuestos compatibles/i,
    })
    expect(submitButton).toBeDisabled()
    expect(screen.getByLabelText(/motorización/i)).toBeInTheDocument()

    // Elegir 1.6L habilita el botón y devuelve solo piezas de 1.6L
    fireEvent.change(screen.getByLabelText(/motorización/i), {
      target: { value: '1.6L' },
    })
    expect(submitButton).toBeEnabled()
    fireEvent.click(submitButton)

    const results16 = within(screen.getByLabelText('Resultados del catálogo'))
    expect(results16.getByText(/TY-PF-1601/)).toBeInTheDocument()
    expect(results16.getByText(/TY-FA-1602/)).toBeInTheDocument()
    expect(results16.queryByText(/TY-PF-2001/)).not.toBeInTheDocument()

    // Cambiar a 2.0L muestra solo piezas 2.0L, incluyendo «Solicitar cotización»
    fireEvent.change(screen.getByLabelText(/motorización/i), {
      target: { value: '2.0L' },
    })
    fireEvent.click(submitButton)

    const results20 = within(screen.getByLabelText('Resultados del catálogo'))
    expect(results20.getByText(/TY-PF-2001/)).toBeInTheDocument()
    expect(results20.getByText(/TY-BO-2004/)).toBeInTheDocument()
    expect(results20.getByText('Solicitar cotización')).toBeInTheDocument()
    expect(results20.queryByText(/TY-PF-1601/)).not.toBeInTheDocument()
  })

  test('muestra promociones vigentes y omite promociones vencidas (IT-SC-003)', () => {
    renderCatalog()

    expect(screen.getByText(/promociones vigentes/i)).toBeInTheDocument()
    expect(screen.getByText(/-15%/i)).toBeInTheDocument()
    expect(screen.queryByText(/-20%/i)).not.toBeInTheDocument()
  })

  test('permite buscar por código alterno normalizado y maneja código inexistente sin error', () => {
    renderCatalog()

    fireEvent.click(
      screen.getByRole('tab', { name: /buscar por código o nombre/i }),
    )

    const input = screen.getByPlaceholderText(/TY-PF-1601/i)
    fireEvent.change(input, { target: { value: '0446502220' } })
    fireEvent.click(screen.getByRole('button', { name: /^buscar$/i }))

    const results = within(screen.getByLabelText('Resultados del catálogo'))
    expect(results.getByText(/TY-PF-1601/)).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'NO-EXISTE-999' } })
    fireEvent.click(screen.getByRole('button', { name: /^buscar$/i }))

    expect(
      screen.getByText(/no encontramos repuestos que coincidan/i),
    ).toBeInTheDocument()
  })
})
