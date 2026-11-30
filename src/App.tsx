import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './web/components/protected-route'
import { ClientSessionProvider } from './web/context/client-session-context'
import { WebLayout } from './web/layouts/web-layout'
import { AccountStatementPage } from './web/pages/account-statement-page'
import { AssistantPage } from './web/pages/assistant-page'
import { CartPage } from './web/pages/cart-page'
import { CatalogPage } from './web/pages/catalog-page'
import { ForgotPasswordPage } from './web/pages/forgot-password-page'
import { HomePage } from './web/pages/home-page'
import { LoginPage } from './web/pages/login-page'
import { OrdersPage } from './web/pages/orders-page'
import { PartDetailPage } from './web/pages/part-detail-page'
import { ProfilePage } from './web/pages/profile-page'
import { RegisterPage } from './web/pages/register-page'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
})

/**
 * Definición de rutas públicas y privadas de la plataforma web cliente de Karsys.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<WebLayout />}>
        {/* Rutas públicas */}
        <Route path="/" element={<HomePage />} />
        <Route path="/catalogo" element={<CatalogPage />} />
        <Route path="/catalogo/:code" element={<PartDetailPage />} />
        <Route path="/asistente" element={<AssistantPage />} />
        <Route path="/carrito" element={<CartPage />} />
        <Route path="/iniciar-sesion" element={<LoginPage />} />
        <Route path="/crear-cuenta" element={<RegisterPage />} />
        <Route path="/recuperar-contrasena" element={<ForgotPasswordPage />} />

        {/* Rutas privadas del portal de clientes */}
        <Route
          path="/mis-pedidos"
          element={
            <ProtectedRoute>
              <OrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/estado-de-cuenta"
          element={
            <ProtectedRoute>
              <AccountStatementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/mi-perfil"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

/**
 * Componente raíz de la aplicación web cliente de Karsys.
 */
export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ClientSessionProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ClientSessionProvider>
    </QueryClientProvider>
  )
}

export default App
