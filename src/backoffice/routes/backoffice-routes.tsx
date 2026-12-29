import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { BackofficeAuthProvider } from '../components/backoffice-auth-context'
import { BackofficeDataProvider } from '../components/backoffice-data-context'
import { BackofficeLayout } from '../components/backoffice-layout'
import { RequireAuth, RoleGuard } from '../components/role-guard'
import { BACKOFFICE_ROUTES } from '../data/navigation'
import { AdminDashboardPage } from '../pages/admin-dashboard-page'
import { AdminLoginPage } from '../pages/admin-login-page'
import { CashierPage } from '../pages/cashier-page'
import { CatalogPage } from '../pages/catalog-page'
import { InventoryKardexPage } from '../pages/inventory-kardex-page'
import { InventoryMovementsPage } from '../pages/inventory-movements-page'
import { InvoicingPage } from '../pages/invoicing-page'
import { OrdersDispatchPage } from '../pages/orders-dispatch-page'
import { PosPage } from '../pages/pos-page'
import { PurchaseOrderCreatePage } from '../pages/purchase-order-create-page'
import { PurchasesPage } from '../pages/purchases-page'
import { ReceivablesPage } from '../pages/receivables-page'
import { RmaPage } from '../pages/rma-page'
import { SystemAuditPage } from '../pages/system-audit-page'
import type { BackofficeRouteMeta } from '../types/auth'

function renderScreenElement(routeMeta: BackofficeRouteMeta): ReactNode {
  switch (routeMeta.code) {
    case 'BO-01':
      return <AdminDashboardPage />
    case 'BO-02':
      return <CatalogPage />
    case 'BO-03':
      return <PosPage />
    case 'BO-04':
      return <OrdersDispatchPage />
    case 'BO-05':
      return <CashierPage />
    case 'BO-06':
      return <InvoicingPage />
    case 'BO-07':
      return <ReceivablesPage />
    case 'BO-08':
      return <InventoryKardexPage />
    case 'BO-09':
      return <InventoryMovementsPage />
    case 'BO-10':
      return <PurchasesPage />
    case 'BO-11':
      return <RmaPage />
    case 'BO-12':
      return <SystemAuditPage />
  }
}

/**
 * Configuración de rutas del Backoffice (/admin/login y /admin/*) con protección RBAC
 * y proveedor de estado operativo compartido.
 */
export function BackofficeRoutes() {
  const subRoutes = BACKOFFICE_ROUTES.filter((route) => route.code !== 'BO-01')
  const purchasingRoute = BACKOFFICE_ROUTES.find(
    (route) => route.code === 'BO-10',
  )

  return (
    <BackofficeAuthProvider>
      <BackofficeDataProvider>
        <Routes>
          <Route path="login" element={<AdminLoginPage />} />

          <Route
            element={
              <RequireAuth>
                <BackofficeLayout />
              </RequireAuth>
            }
          >
            <Route
              index
              element={<Navigate to="/admin/catalogo" replace />}
            />

            {subRoutes.map((routeMeta) => {
              const relativePath = routeMeta.path.replace(/^\/admin\//, '')
              return (
                <Route
                  key={routeMeta.code}
                  path={relativePath}
                  element={
                    <RoleGuard
                      screenCode={routeMeta.code}
                      allowedRoles={routeMeta.allowedRoles}
                    >
                      {renderScreenElement(routeMeta)}
                    </RoleGuard>
                  }
                />
              )
            })}

            {purchasingRoute && (
              <Route
                path="inventario/compras/nueva"
                element={
                  <RoleGuard
                    screenCode={purchasingRoute.code}
                    allowedRoles={purchasingRoute.allowedRoles}
                  >
                    <PurchaseOrderCreatePage />
                  </RoleGuard>
                }
              />
            )}

            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Routes>
      </BackofficeDataProvider>
    </BackofficeAuthProvider>
  )
}
