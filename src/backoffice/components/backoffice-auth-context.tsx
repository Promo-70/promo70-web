import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { loginWithBackend } from '../../common/api/domains/auth-api'
import { SESSION_EXPIRED_EVENT } from '../../common/api/graphql-client'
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

function mapBackendRoles(
  roles: ReadonlyArray<string>,
  fallbackRole: InternalRole = 'ADMIN_SISTEMA',
): InternalRole {
  const matched = roles.find((r): r is InternalRole =>
    (ALL_INTERNAL_ROLES as ReadonlyArray<string>).includes(r),
  )
  return matched ?? fallbackRole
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
      fallbackRole: InternalRole = 'ADMIN_SISTEMA',
    ) => {
      const payload = await loginWithBackend({
        login: email.trim(),
        password,
      })
      const resolvedRole = mapBackendRoles(payload.user.roles, fallbackRole)
      persistUser({
        id: payload.user.id,
        fullName:
          payload.user.fullName ||
          `${payload.user.username} (${ROLE_LABELS[resolvedRole]})`,
        email: payload.user.email,
        role: resolvedRole,
        accessToken: payload.accessToken,
      })
    },
    [persistUser],
  )

  const logout = useCallback(() => {
    persistUser(null)
  }, [persistUser])

  useEffect(() => {
    const handleSessionExpired = () => {
      persistUser(null)
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired)
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired)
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
