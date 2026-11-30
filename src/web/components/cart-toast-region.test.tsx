import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MOCK_CATALOG_PARTS } from '../../shared/data/mock-catalog'
import { ClientSessionProvider } from '../context/client-session-context'
import { useClientSession } from '../context/use-client-session'
import { CartToastRegion } from './cart-toast-region'

const SAMPLE_PART = MOCK_CATALOG_PARTS[0]

function AddToCartHarness() {
  const { addToCart } = useClientSession()
  return (
    <button type="button" onClick={() => addToCart(SAMPLE_PART, 2)}>
      Agregar pieza de prueba
    </button>
  )
}

function renderToastHarness(initialRoute = '/catalogo') {
  return render(
    <ClientSessionProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AddToCartHarness />
        <CartToastRegion />
      </MemoryRouter>
    </ClientSessionProvider>,
  )
}

describe('CartToastRegion', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('muestra la notificación al agregar un repuesto con enlace directo a /carrito', () => {
    renderToastHarness()

    fireEvent.click(
      screen.getByRole('button', { name: /agregar pieza de prueba/i }),
    )

    const status = screen.getByRole('status')
    expect(status).toBeInTheDocument()
    expect(status).toHaveTextContent('Agregado al carrito')
    expect(status).toHaveTextContent('+2')
    expect(status).toHaveTextContent(SAMPLE_PART.name)
    expect(status).toHaveTextContent(SAMPLE_PART.code)

    const cartLink = screen.getByRole('link', { name: /ver carrito/i })
    expect(cartLink).toHaveAttribute('href', '/carrito')
  })

  it('cierra manualmente la notificación al hacer clic en Cerrar notificación', () => {
    renderToastHarness()

    fireEvent.click(
      screen.getByRole('button', { name: /agregar pieza de prueba/i }),
    )
    expect(screen.getByRole('status')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /cerrar notificación/i }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('desaparece automáticamente después de 3800 ms', () => {
    vi.useFakeTimers()
    renderToastHarness()

    fireEvent.click(
      screen.getByRole('button', { name: /agregar pieza de prueba/i }),
    )
    expect(screen.getByRole('status')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(3800)
    })

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
