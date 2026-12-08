import { createContext, useContext } from 'react'
import type {
  BcvRateInfo,
  ConnectionStatus,
  CurrencyDisplayMode,
} from '../../common/types/operational'
import type { BackofficeUser, InternalRole } from '../types/auth'

export interface BackofficeAuthContextValue {
  user: BackofficeUser | null
  accessToken: string | null
  login: (
    email: string,
    password: string,
    fallbackRole?: InternalRole,
  ) => Promise<void>
  logout: () => void
  switchRole: (role: InternalRole) => void
  bcvRate: BcvRateInfo
  updateBcvRate: (rate: string) => void
  currencyMode: CurrencyDisplayMode
  setCurrencyMode: (mode: CurrencyDisplayMode) => void
  connectionStatus: ConnectionStatus
  toggleConnectionStatus: () => void
  lastSyncedAt: string
}

export const BackofficeAuthContext =
  createContext<BackofficeAuthContextValue | null>(null)

/**
 * Hook para consumir el contexto de autenticación y estado operativo del Backoffice.
 */
export function useBackofficeAuth(): BackofficeAuthContextValue {
  const ctx = useContext(BackofficeAuthContext)
  if (!ctx) {
    throw new Error(
      'useBackofficeAuth debe utilizarse dentro de BackofficeAuthProvider',
    )
  }
  return ctx
}
