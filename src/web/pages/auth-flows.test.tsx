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
      <ClientSessionProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <AppRoutes />
        </MemoryRouter>
      </ClientSessionProvider>
    </QueryClientProvider>,
  )
}

describe('Flujos de Autenticación (UI-WEB-002 y UI-WEB-003)', () => {
  test('UI-WEB-002: valida campos obligatorios y rechaza contraseña débil de 4 caracteres', async () => {
    renderAt('/crear-cuenta')

    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }))

    expect(
      await screen.findByText(/ingresa tu nombre completo/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/ingresa tu correo electrónico/i),
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: 'Luis Pérez' },
    })
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), {
      target: { value: 'luis@ejemplo.com' },
    })
    fireEvent.change(screen.getByLabelText(/^contraseña$/i), {
      target: { value: '1234' },
    })
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: '1234' },
    })
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }))

    expect(
      await screen.findByText(/al menos 8 caracteres/i),
    ).toBeInTheDocument()
  })

  test('UI-WEB-002 / IT-PL-001: rechaza inicio de sesión sin correo confirmado (PL-001)', async () => {
    renderAt('/iniciar-sesion')

    fireEvent.change(screen.getByLabelText(/correo electrónico/i), {
      target: { value: 'pendiente@ejemplo.com' },
    })
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: 'Karsys2026' },
    })
    fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    expect(await screen.findByText(/PL-001/i)).toBeInTheDocument()
  })

  test('UI-WEB-002 / UT-PL-010: registro con correo existente muestra el mismo mensaje neutro', async () => {
    renderAt('/crear-cuenta')

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: 'Carlos Mendoza' },
    })
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), {
      target: { value: 'carlos.mendoza@ejemplo.com' },
    })
    fireEvent.change(screen.getByLabelText(/^contraseña$/i), {
      target: { value: 'Karsys2026' },
    })
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: 'Karsys2026' },
    })
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }))

    expect(
      await screen.findByText(/revisa tu correo electrónico/i),
    ).toBeInTheDocument()
    expect(screen.queryByText(/ya está registrado/i)).not.toBeInTheDocument()
  })

  test('UI-WEB-003 / IT-PL-002: enlace de restablecimiento vencido muestra PL-002 y ofrece pedir uno nuevo', async () => {
    renderAt('/recuperar-contrasena')

    fireEvent.change(screen.getByLabelText(/correo electrónico/i), {
      target: { value: 'noexiste@ejemplo.com' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: /enviar enlace de restablecimiento/i }),
    )

    expect(
      await screen.findByText(/si el correo corresponde a una cuenta/i),
    ).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: /probar enlace vencido/i }),
    )
    fireEvent.change(screen.getByLabelText(/^nueva contraseña$/i), {
      target: { value: 'NuevaPass2026' },
    })
    fireEvent.change(screen.getByLabelText(/confirmar nueva contraseña/i), {
      target: { value: 'NuevaPass2026' },
    })
    fireEvent.click(
      screen.getByRole('button', { name: /guardar nueva contraseña/i }),
    )

    expect(await screen.findByText(/PL-002/i)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /solicitar un nuevo enlace/i }),
    ).toBeInTheDocument()
  })
})
