/**
 * Cliente HTTP ligero para consumir el endpoint único GraphQL (/graphql)
 * de promo70-backend cumpliendo los estándares de errores ÁREA-NNN.
 */

export const DEFAULT_GRAPHQL_URL = 'https://promo70api.amoreno.online/graphql'

export interface GraphqlErrorExtensions {
  code?: string
  details?: Record<string, unknown>
  traceId?: string
}

export interface GraphqlResponseError {
  message: string
  extensions?: GraphqlErrorExtensions
}

interface GraphqlResponsePayload<TData> {
  data?: TData
  errors?: GraphqlResponseError[]
}

/**
 * Error tipado para fallos de red o respuestas GraphQL con arreglo `errors`.
 */
export class GraphqlClientError extends Error {
  readonly code?: string
  readonly details?: Record<string, unknown>
  readonly traceId?: string
  readonly status?: number

  constructor(
    message: string,
    options?: {
      code?: string
      details?: Record<string, unknown>
      traceId?: string
      status?: number
    },
  ) {
    super(message)
    this.name = 'GraphqlClientError'
    this.code = options?.code
    this.details = options?.details
    this.traceId = options?.traceId
    this.status = options?.status
  }
}

/**
 * Resuelve la URL del endpoint GraphQL desde variables de entorno de Vite.
 */
export function getGraphqlUrl(): string {
  const configured = import.meta.env.VITE_GRAPHQL_URL
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim()
  }
  return DEFAULT_GRAPHQL_URL
}

/**
 * Ejecuta una consulta o mutación GraphQL contra el backend configurado.
 */
export async function graphqlRequest<
  TData,
  TVariables extends Record<string, unknown> = Record<string, never>,
>(
  query: string,
  variables?: TVariables,
  options?: {
    signal?: AbortSignal
    accessToken?: string
  },
): Promise<TData> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept-Language': 'es',
  }

  if (options?.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`
  }

  const response = await fetch(getGraphqlUrl(), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      query,
      ...(variables !== undefined ? { variables } : {}),
    }),
    signal: options?.signal,
  })

  if (!response.ok) {
    throw new GraphqlClientError(
      'No pudimos conectar con el servidor en este momento. Intenta nuevamente en unos segundos.',
      { status: response.status },
    )
  }

  const payload = (await response.json()) as GraphqlResponsePayload<TData>

  if (payload.errors && payload.errors.length > 0) {
    const first = payload.errors[0]
    throw new GraphqlClientError(
      first.message || 'Ocurrió un error al consultar el servicio.',
      {
        code: first.extensions?.code,
        details: first.extensions?.details,
        traceId: first.extensions?.traceId,
        status: response.status,
      },
    )
  }

  if (payload.data === undefined) {
    throw new GraphqlClientError(
      'La respuesta del servidor no incluyó datos válidos.',
      { status: response.status },
    )
  }

  return payload.data
}
