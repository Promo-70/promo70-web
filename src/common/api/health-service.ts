import { getApiBaseUrl, getConfiguredApiDisplayUrl } from './graphql-client'

export interface ApiHealthStatus {
  ok: boolean
  status: string
  latencyMs: number
  endpoint: string
  checkedAt: string
}

/**
 * Verifica disponibilidad y latencia del backend mediante GET /health.
 */
export async function checkApiHealth(
  signal?: AbortSignal,
): Promise<ApiHealthStatus> {
  const baseUrl = getApiBaseUrl()
  const requestEndpoint = `${baseUrl}/health`
  const displayBase = getConfiguredApiDisplayUrl()
  const endpoint = displayBase ? `${displayBase}/health` : requestEndpoint
  const startedAt = performance.now()

  try {
    const response = await fetch(requestEndpoint, {
      method: 'GET',
      signal,
    })
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt))

    if (!response.ok) {
      return {
        ok: false,
        status: `HTTP ${response.status}`,
        latencyMs,
        endpoint,
        checkedAt: new Date().toISOString(),
      }
    }

    let statusText = 'ok'
    try {
      const data = (await response.json()) as { status?: string }
      if (typeof data.status === 'string' && data.status.trim()) {
        statusText = data.status
      }
    } catch {
      // Respuesta no JSON con HTTP 200 sigue considerándose saludable.
    }

    return {
      ok: true,
      status: statusText,
      latencyMs,
      endpoint,
      checkedAt: new Date().toISOString(),
    }
  } catch {
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt))
    return {
      ok: false,
      status: 'Sin conexión',
      latencyMs,
      endpoint,
      checkedAt: new Date().toISOString(),
    }
  }
}
