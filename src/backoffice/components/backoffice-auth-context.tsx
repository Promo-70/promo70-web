import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  loginWithBackend,
  logoutFromBackend,
} from '../../common/api/domains/auth-api'
import {
  GraphQLRequestError,
  SESSION_EXPIRED_EVENT,
  SESSION_REFRESHED_EVENT,
  type SessionRefreshedDetail,
} from '../../common/api/graphql-client'
import type {
  BcvRateInfo,
  ConnectionStatus,
  CurrencyDisplayMode,
} from '../../common/types/operational'
import { ALL_INTERNAL_ROLES, ROLE_LABELS } from '../data/navigation'
import type { BackofficeUser, InternalRole } from '../types/auth'
import {
  BackofficeAuthContext,
  type BackofficeAuthContextValue,
} from './backoffice-auth-store'

const STORAGE_KEY = 'karsys_backoffice_user'

const BACKEND_ROLE_ALIASES: Readonly<Record<string, InternalRole>> = {
  ADMIN: 'ADMIN_SISTEMA',
  GERENTE: 'GERENCIA',
  VENDEDOR: 'VENDEDOR_MOSTRADOR',
  CATALOGO: 'GESTOR_CATALOGO',
}

function mapBackendRoles(roles: ReadonlyArray<string>): InternalRole | null {
  for (const rawRole of roles) {
    const normalized = rawRole.trim().toUpperCase()
    if ((ALL_INTERNAL_ROLES as ReadonlyArray<string>).includes(normalized)) {
      return normalized as InternalRole
    }
    const aliased = BACKEND_ROLE_ALIASES[normalized]
    if (aliased) {
      return aliased
    }
  }
  return null
}

function readStoredUser(): BackofficeUser | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return null
    }
    return JSON.parse(raw) as BackofficeUser
  } catch {
    return null
  }
}

/**
 * Proveedor de sesión administrativa (RBAC) y estado operativo transversal (BCV y conectividad).
 */
export function BackofficeAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<BackofficeUser | null>(() => readStoredUser())
  const [currencyMode, setCurrencyMode] = useState<CurrencyDisplayMode>('DUAL')
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('ONLINE')
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(() =>
    new Date().toISOString(),
  )
  const [bcvRate, setBcvRate] = useState<BcvRateInfo>(() => ({
    rate: '64.8500',
    updatedAt: new Date().toISOString(),
  }))

  const persistUser = useCallback((nextUser: BackofficeUser | null) => {
    setUser(nextUser)
    try {
      if (nextUser) {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser))
      } else {
        sessionStorage.removeItem(STORAGE_KEY)
      }
    } catch {
      // Ignora restricciones de almacenamiento en entornos restringidos.
    }
  }, [])

  const login = useCallback(
    async (
      email: string,
      password: string,
      _ignoredFallbackRole?: InternalRole,
    ) => {
      void _ignoredFallbackRole
      const payload = await loginWithBackend({
        login: email.trim(),
        password,
        client: 'BACKOFFICE',
      })
      const resolvedRole = mapBackendRoles(payload.user.roles)
      if (!resolvedRole) {
        throw new GraphQLRequestError({
          message:
            'Tu cuenta no posee un rol interno autorizado para ingresar al Backoffice.',
          extensions: { code: 'FORBIDDEN' },
        })
      }
      const now = Date.now()
      persistUser({
        id: payload.user.id,
        fullName:
          payload.user.fullName ||
          `${payload.user.username} (${ROLE_LABELS[resolvedRole]})`,
        email: payload.user.email,
        role: resolvedRole,
        accessToken: payload.accessToken,
        refreshToken: payload.refreshToken,
        accessExpiresAt: now + payload.expiresIn * 1000,
        refreshExpiresAt: now + payload.refreshExpiresIn * 1000,
      })
    },
    [persistUser],
  )

  const logout = useCallback(() => {
    const activeAccessToken = user?.accessToken
    const activeRefreshToken = user?.refreshToken
    persistUser(null)
    if (activeAccessToken && activeRefreshToken) {
      void logoutFromBackend(activeAccessToken, activeRefreshToken).catch(
        () => {
          // El cierre local se mantiene aunque la red falle.
        },
      )
    }
  }, [persistUser, user?.accessToken, user?.refreshToken])

  useEffect(() => {
    const handleSessionExpired = () => {
      persistUser(null)
    }
    const handleSessionRefreshed = (event: Event) => {
      const detail = (event as CustomEvent<SessionRefreshedDetail>).detail
      if (!detail) {
        return
      }
      setUser((prev) => {
        if (!prev) {
          return prev
        }
        const nextUser: BackofficeUser = {
          ...prev,
          accessToken: detail.accessToken,
          refreshToken: detail.refreshToken,
          accessExpiresAt: detail.accessExpiresAt,
          refreshExpiresAt: detail.refreshExpiresAt,
        }
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser))
        } catch {
          // Ignora restricciones de almacenamiento.
        }
        return nextUser
      })
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired)
    window.addEventListener(SESSION_REFRESHED_EVENT, handleSessionRefreshed)
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired)
      window.removeEventListener(
        SESSION_REFRESHED_EVENT,
        handleSessionRefreshed,
      )
    }
  }, [persistUser])

  const switchRole = useCallback(
    (role: InternalRole) => {
      if (!user) {
        return
      }
      const baseName = user.email.split('@')[0] || 'Operador'
      persistUser({
        ...user,
        role,
        fullName: `${baseName} (${ROLE_LABELS[role]})`,
      })
    },
    [persistUser, user],
  )

  const updateBcvRate = useCallback((rate: string) => {
    setBcvRate({
      rate,
      updatedAt: new Date().toISOString(),
    })
  }, [])

  const toggleConnectionStatus = useCallback(() => {
    setConnectionStatus((prev) => {
      const next = prev === 'ONLINE' ? 'OFFLINE' : 'ONLINE'
      if (next === 'ONLINE') {
        setLastSyncedAt(new Date().toISOString())
      }
      return next
    })
  }, [])

  const value = useMemo<BackofficeAuthContextValue>(
    () => ({
      user,
      accessToken: user?.accessToken ?? null,
      login,
      logout,
      switchRole,
      bcvRate,
      updateBcvRate,
      currencyMode,
      setCurrencyMode,
      connectionStatus,
      toggleConnectionStatus,
      lastSyncedAt,
    }),
    [
      user,
      login,
      logout,
      switchRole,
      bcvRate,
      updateBcvRate,
      currencyMode,
      connectionStatus,
      toggleConnectionStatus,
      lastSyncedAt,
    ],
  )

  return (
    <BackofficeAuthContext.Provider value={value}>
      {children}
    </BackofficeAuthContext.Provider>
  )
}
