import { Activity, RefreshCw, WifiOff } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  checkApiHealth,
  type ApiHealthStatus,
} from '../../common/api/health-service'
import type { ConnectionStatus } from '../../common/types/operational'
import { formatShortTime } from '../../common/utils/currency'

export interface ApiHealthBadgeProps {
  connectionStatus?: ConnectionStatus
  lastSyncedAt?: string
}

/**
 * Indicador compacto y unificado del estado de conexión (RNF-04) y salud de la API /health.
 */
export function ApiHealthBadge({
  connectionStatus = 'ONLINE',
  lastSyncedAt,
}: ApiHealthBadgeProps) {
  const [health, setHealth] = useState<ApiHealthStatus | null>(null)
  const [checking, setChecking] = useState(true)

  const runCheck = useCallback(async (signal?: AbortSignal) => {
    setChecking(true)
    const result = await checkApiHealth(signal)
    if (!signal?.aborted) {
      setHealth(result)
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void checkApiHealth(controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setHealth(result)
        setChecking(false)
      }
    })
    return () => controller.abort()
  }, [])

  const isSimulatedOffline = connectionStatus === 'OFFLINE'
  const isConnected = !isSimulatedOffline && health?.ok === true
  const syncSuffix = lastSyncedAt ? ` · ${formatShortTime(lastSyncedAt)}` : ''

  if (isSimulatedOffline) {
    return (
      <span
        role="status"
        title={`Modo sin conexión activo${lastSyncedAt ? ` · Última sincronización ${formatShortTime(lastSyncedAt)}` : ''}`}
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800"
      >
        <WifiOff className="h-3 w-3 shrink-0" />
        <span>Sin conexión{syncSuffix}</span>
      </span>
    )
  }

  return (
    <button
      type="button"
      role="status"
      onClick={() => void runCheck()}
      title={
        health
          ? `API: ${health.endpoint} (${health.status} · ${health.latencyMs} ms)${lastSyncedAt ? ` · Datos: ${formatShortTime(lastSyncedAt)}` : ''}`
          : 'Verificando conexión con la API...'
      }
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
        checking
          ? 'border-slate-200 bg-slate-50 text-slate-600'
          : isConnected
            ? 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
            : 'border-red-200 bg-red-50 text-[#7A1622] hover:bg-red-100'
      }`}
    >
      {checking ? (
        <RefreshCw className="h-3 w-3 animate-spin text-slate-500" />
      ) : isConnected ? (
        <Activity className="h-3 w-3 text-[#0D9488]" />
      ) : (
        <WifiOff className="h-3 w-3" />
      )}
      <span>
        {checking
          ? 'Sincronizando...'
          : isConnected
            ? `En línea · ${health.latencyMs} ms`
            : `Sin conexión${syncSuffix}`}
      </span>
    </button>
  )
}
