import { useCallback, useMemo, useState, type ReactNode } from 'react'
import type {
  BcvRateInfo,
  ConnectionStatus,
  CurrencyDisplayMode,
} from '../../common/types/operational'
import { ROLE_LABELS } from '../data/navigation'
import type { BackofficeUser, InternalRole } from '../types/auth'
import {
  BackofficeAuthContext,
  type BackofficeAuthContextValue,
} from './backoffice-auth-store'

const STORAGE_KEY = 'karsys_backoffice_user'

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
    (email: string, role: InternalRole) => {
      const normalizedEmail = email.trim() || 'operador@karsys.com'
      const namePart = normalizedEmail.split('@')[0] || 'Operador'
      persistUser({
        id: '01950000-0000-7000-8000-000000000001',
        fullName: `${namePart} (${ROLE_LABELS[role]})`,
        email: normalizedEmail,
        role,
      })
    },
    [persistUser],
  )

  const logout = useCallback(() => {
    persistUser(null)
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
