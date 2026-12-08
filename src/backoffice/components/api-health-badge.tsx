import { Activity, RefreshCw, WifiOff } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  checkApiHealth,
  type ApiHealthStatus,
} from '../../common/api/health-service'

/**
 * Indicador compacto del estado de conexión contra GET /health del backend.
 */
export function ApiHealthBadge() {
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

  const isConnected = health?.ok === true

  return (
    <button
      type="button"
      onClick={() => void runCheck()}
      title={
        health
          ? `API: ${health.endpoint} (${health.status} · ${health.latencyMs} ms)`
          : 'Verificando conexión con la API...'
      }
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
        checking
          ? 'border-slate-200 bg-slate-50 text-slate-600'
          : isConnected
            ? 'border-[#0D9488]/30 bg-[#0D9488]/10 text-[#0D9488] hover:bg-[#0D9488]/15'
            : 'border-red-200 bg-red-50 text-[#7A1622] hover:bg-red-100'
      }`}
    >
      {checking ? (
        <RefreshCw className="h-3 w-3 animate-spin" />
      ) : isConnected ? (
        <Activity className="h-3 w-3" />
      ) : (
        <WifiOff className="h-3 w-3" />
      )}
      <span>
        {checking
          ? 'API...'
          : isConnected
            ? `Conectado · ${health.latencyMs} ms`
            : 'Sin conexión'}
      </span>
    </button>
  )
}
