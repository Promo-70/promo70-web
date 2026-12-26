import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, test } from 'vitest'
import { BackofficeAuthProvider } from './backoffice/components/backoffice-auth-context'
import { BackofficeDataProvider } from './backoffice/components/backoffice-data-context'
import { RequireAuth, RoleGuard } from './backoffice/components/role-guard'
import { AdminLoginPage } from './backoffice/pages/admin-login-page'
import { OrdersDispatchPage } from './backoffice/pages/orders-dispatch-page'
import { computeSellableStock } from './backoffice/utils/inventory'
import { convertUsdToVes } from './common/utils/currency'

describe('Karsys Motriz Backoffice', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  test('redirige una ruta protegida sin sesión hacia /admin/login', () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <BackofficeAuthProvider>
          <Routes>
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin"
              element={
                <RequireAuth>
                  <div>Dashboard Protegido</div>
                </RequireAuth>
              }
            />
          </Routes>
        </BackofficeAuthProvider>
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { name: /acceso administrativo/i }),
    ).toBeInTheDocument()
  })

  test('muestra alerta AUTH-403 cuando un rol no autorizado intenta acceder a un módulo', () => {
    sessionStorage.setItem(
      'karsys_backoffice_user',
      JSON.stringify({
        id: '01950000-0000-7000-8000-000000000001',
        fullName: 'Cajero Test',
        email: 'cajero@karsys.com',
        role: 'CAJERO',
      }),
    )

    render(
      <MemoryRouter initialEntries={['/admin/sistema/auditoria']}>
        <BackofficeAuthProvider>
          <Routes>
            <Route
              path="/admin/sistema/auditoria"
              element={
                <RoleGuard
                  screenCode="BO-12"
                  allowedRoles={['ADMIN_SISTEMA', 'AUDITOR']}
                >
                  <div>Auditoría</div>
                </RoleGuard>
              }
            />
          </Routes>
        </BackofficeAuthProvider>
      </MemoryRouter>,
    )

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(
      /acceso denegado a configuración y auditoría/i,
    )
    expect(alert).toHaveTextContent(/no cuenta con permisos para acceder/i)
  })

  test('calcula conversión bimonetaria USD a VES y stock vendible neto (RN-11)', () => {
    expect(convertUsdToVes('100.00', '64.8500')).toBe('6485.00')
    expect(convertUsdToVes('38.48', '64.8500')).toBe('2495.43')

    expect(
      computeSellableStock({
        physicalTotal: 20,
        reserved: 4,
        damaged: 1,
        custody: 1,
      }),
    ).toBe(14)

    // Nunca negativo
    expect(
      computeSellableStock({
        physicalTotal: 2,
        reserved: 3,
        damaged: 1,
        custody: 0,
      }),
    ).toBe(0)
  })

  test('bloquea el despacho en BO-04 cuando el pedido tiene pago sin verificar (PAG-001 / RN-07)', () => {
    sessionStorage.setItem(
      'karsys_backoffice_user',
      JSON.stringify({
        id: '01950000-0000-7000-8000-000000000002',
        fullName: 'Almacenista Test',
        email: 'almacen@karsys.com',
        role: 'ALMACENISTA',
      }),
    )

    render(
      <MemoryRouter initialEntries={['/admin/ventas/pedidos']}>
        <BackofficeAuthProvider>
          <BackofficeDataProvider>
            <OrdersDispatchPage />
          </BackofficeDataProvider>
        </BackofficeAuthProvider>
      </MemoryRouter>,
    )

    // Selecciona el pedido PED-2026-0149 cuyo pago está en REPORTED (sin verificar)
    fireEvent.click(screen.getByText('PED-2026-0149'))

    expect(screen.getByRole('status')).toHaveTextContent(
      /pago pendiente de verificación por caja.*despacho permanecerá bloqueado/i,
    )
    expect(
      screen.getByRole('button', { name: /registrar despacho/i }),
    ).toBeDisabled()
  })
})
