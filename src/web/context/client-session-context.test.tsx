import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MOCK_CATALOG_PARTS } from '../../shared/data/mock-catalog'
import { ClientSessionProvider } from './client-session-context'
import { useClientSession } from './use-client-session'

function PersistenceHarness() {
  const {
    session,
    cartCount,
    registerAccount,
    confirmEmailByToken,
    loginWithCredentials,
    addToCart,
  } = useClientSession()

  const handleRegisterAndConfirm = () => {
    const res = registerAccount({
      fullName: 'María Pérez',
      email: 'maria.perez@gmail.com',
      password: 'Password2026',
    })
    if (res.demoToken) {
      confirmEmailByToken(res.demoToken)
    }
  }

  return (
    <div>
      <p data-testid="active-email">{session?.email ?? 'anonimo'}</p>
      <p data-testid="cart-count">{cartCount}</p>
      <button type="button" onClick={handleRegisterAndConfirm}>
        Registrar y confirmar
      </button>
      <button
        type="button"
        onClick={() =>
          loginWithCredentials('maria.perez@gmail.com', 'Password2026')
        }
      >
        Iniciar con nueva cuenta
      </button>
      <button
        type="button"
        onClick={() => addToCart(MOCK_CATALOG_PARTS[0], 1)}
      >
        Agregar repuesto
      </button>
    </div>
  )
}

describe('ClientSessionProvider (persistencia localStorage)', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('persiste cuentas registradas, sesión activa y carrito tras recargar', () => {
    const firstMount = render(
      <ClientSessionProvider>
        <PersistenceHarness />
      </ClientSessionProvider>,
    )

    fireEvent.click(
      screen.getByRole('button', { name: /registrar y confirmar/i }),
    )
    fireEvent.click(screen.getByRole('button', { name: /agregar repuesto/i }))
    firstMount.unmount()

    // Segundo montaje simulando recarga de página (F5)
    const secondMount = render(
      <ClientSessionProvider>
        <PersistenceHarness />
      </ClientSessionProvider>,
    )

    expect(screen.getByTestId('cart-count')).toHaveTextContent('1')
    fireEvent.click(
      screen.getByRole('button', { name: /iniciar con nueva cuenta/i }),
    )
    expect(screen.getByTestId('active-email')).toHaveTextContent(
      'maria.perez@gmail.com',
    )
    secondMount.unmount()

    // Tercer montaje verificando que la sesión iniciada también se mantiene
    render(
      <ClientSessionProvider>
        <PersistenceHarness />
      </ClientSessionProvider>,
    )
    expect(screen.getByTestId('active-email')).toHaveTextContent(
      'maria.perez@gmail.com',
    )
  })
})
