import type { ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { HomologatedErrorAlert } from '../../common/components/homologated-error-alert'
import {
  BACKOFFICE_ROUTES,
  ROLE_LABELS,
  canAccessRoute,
} from '../data/navigation'
import type { BackofficeScreenCode, InternalRole } from '../types/auth'
import { useBackofficeAuth } from './backoffice-auth-store'

/**
 * Protege rutas administrativas redirigiendo a /admin/login cuando no hay sesión activa.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useBackofficeAuth()
  const location = useLocation()

  if (!user) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />
  }

  return <>{children}</>
}

export interface RoleGuardProps {
  screenCode: BackofficeScreenCode
  allowedRoles: ReadonlyArray<InternalRole>
  children: ReactNode
}

/**
 * Control de acceso basado en rol (RBAC) para pantallas BO-01 a BO-12.
 */
export function RoleGuard({
  screenCode,
  allowedRoles,
  children,
}: RoleGuardProps) {
  const { user } = useBackofficeAuth()
  const navigate = useNavigate()

  if (!user) {
    return <Navigate to="/admin/login" replace />
  }

  if (!canAccessRoute(user.role, allowedRoles)) {
    const routeMeta = BACKOFFICE_ROUTES.find(
      (route) => route.code === screenCode,
    )
    const moduleLabel = routeMeta?.shortLabel ?? 'este módulo'

    return (
      <div className="mx-auto max-w-2xl py-8">
        <HomologatedErrorAlert
          error={{
            code: 'AUTH-403',
            title: `Acceso denegado a ${moduleLabel}`,
            message: `Tu rol actual (${ROLE_LABELS[user.role]}) no cuenta con permisos para acceder a este módulo. El intento ha sido registrado para auditoría.`,
            actionLabel: 'Volver al Dashboard',
            severity: 'error',
          }}
          onAction={() => navigate('/admin')}
        />
      </div>
    )
  }

  return <>{children}</>
}
