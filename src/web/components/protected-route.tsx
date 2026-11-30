import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useClientSession } from '../context/use-client-session'

interface ProtectedRouteProps {
  children: ReactNode
}

/**
 * Guarda de rutas privadas del portal de clientes (RN-24, UI-WEB-002).
 * Redirige con replace para evitar que «Atrás» muestre pantallas privadas tras cerrar sesión.
 */
export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated } = useClientSession()
  const location = useLocation()

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/iniciar-sesion"
        replace
        state={{ from: location.pathname }}
      />
    )
  }

  return <>{children}</>
}
