import type { AppError, HomologatedErrorCode } from '../types/operational'

export interface GraphQLErrorDetails {
  field?: string
  reason?: 'REQUIRED' | 'INVALID' | string
  [key: string]: unknown
}

export interface GraphQLErrorExtensions {
  code?: string
  details?: GraphQLErrorDetails
  traceId?: string
}

export interface GraphQLFormattedError {
  message: string
  extensions?: GraphQLErrorExtensions
}

export interface GraphQLResponse<TData> {
  data?: TData
  errors?: ReadonlyArray<GraphQLFormattedError>
}

export interface GraphQLRequestOptions {
  accessToken?: string | null
  signal?: AbortSignal
}

/**
 * Retorna la URL base para peticiones: en desarrollo usa rutas relativas proxeadas
 * por Vite (/graphql, /health) para evitar bloqueos CORS; en producción lee VITE_API_URL.
 */
export function getApiBaseUrl(): string {
  if (import.meta.env.DEV) {
    return ''
  }
  const configured = import.meta.env.VITE_API_URL?.trim() ?? ''
  return configured.replace(/\/+$/, '')
}

/**
 * Retorna la URL configurada en VITE_API_URL para mostrarla en diagnósticos.
 */
export function getConfiguredApiDisplayUrl(): string {
  return (import.meta.env.VITE_API_URL?.trim() ?? '').replace(/\/+$/, '')
}

/**
 * Error tipado para respuestas GraphQL con contrato PL-04.
 */
export class GraphQLRequestError extends Error {
  readonly code: string
  readonly details?: GraphQLErrorDetails
  readonly traceId?: string

  constructor(error: GraphQLFormattedError) {
    super(error.message)
    this.name = 'GraphQLRequestError'
    this.code = error.extensions?.code ?? 'API-500'
    this.details = error.extensions?.details
    this.traceId = error.extensions?.traceId
  }
}

function normalizeHomologatedCode(rawCode: string): HomologatedErrorCode {
  if (rawCode.includes('-')) {
    return rawCode as HomologatedErrorCode
  }
  if (rawCode === 'UNAUTHENTICATED') {
    return 'AUTH-401'
  }
  if (rawCode === 'FORBIDDEN') {
    return 'AUTH-403'
  }
  if (rawCode === 'CONFLICT') {
    return 'CAT-409'
  }
  if (rawCode === 'NOT_FOUND') {
    return 'CAT-404'
  }
  return 'API-500'
}

/**
 * Convierte errores GraphQL o de red al contrato AppError consumido por HomologatedErrorAlert (PL-04).
 */
export function toHomologatedAppError(
  error: unknown,
  fallbackMessage = 'No se pudo completar la operación con el servidor.',
): AppError {
  if (error instanceof GraphQLRequestError) {
    const code = normalizeHomologatedCode(error.code)
    const fieldLabel = error.details?.field
      ? ` (Campo: ${error.details.field})`
      : ''

    if (error.code === 'VAL-001') {
      return {
        code,
        title: 'Datos incompletos o inválidos',
        message: `${error.message}${fieldLabel}`,
        traceId: error.traceId,
        severity: 'warning',
      }
    }
    if (error.code === 'CONFLICT') {
      return {
        code,
        title: 'Conflicto de registro',
        message: `${error.message}${fieldLabel}`,
        traceId: error.traceId,
        severity: 'warning',
      }
    }
    if (
      error.code === 'UNAUTHENTICATED' ||
      error.code === 'FORBIDDEN' ||
      error.code === 'AUTH-403' ||
      error.code === 'ACCOUNT_LOCKED'
    ) {
      return {
        code,
        title: 'Autenticación o permisos requeridos',
        message: error.message,
        traceId: error.traceId,
        severity: 'error',
      }
    }
    if (error.code === 'NOT_FOUND') {
      return {
        code,
        title: 'Registro no encontrado',
        message: error.message,
        traceId: error.traceId,
        severity: 'warning',
      }
    }

    return {
      code,
      title: 'No se pudo completar la operación',
      message: error.message || fallbackMessage,
      traceId: error.traceId,
      severity: 'error',
    }
  }

  if (error instanceof TypeError) {
    const isNetworkFailure = /failed to fetch|networkerror|load failed/i.test(
      error.message,
    )
    return {
      code: 'NET-503',
      title: 'Sin conexión con el servidor',
      message: isNetworkFailure
        ? 'No se pudo establecer conexión con el servidor de catálogo. Verifica tu conexión o el estado del servicio.'
        : error.message || fallbackMessage,
      severity: 'error',
    }
  }

  if (error instanceof Error) {
    const isNetworkFailure = /failed to fetch|networkerror|load failed/i.test(
      error.message,
    )
    return {
      code: 'NET-503',
      title: 'Error de comunicación con la API',
      message: isNetworkFailure
        ? 'No se pudo establecer conexión con el servidor de catálogo. Verifica tu conexión o el estado del servicio.'
        : error.message || fallbackMessage,
      severity: 'error',
    }
  }

  return {
    code: 'API-500',
    title: 'Error inesperado',
    message: fallbackMessage,
    severity: 'error',
  }
}

/**
 * Ejecuta una consulta o mutación GraphQL contra /graphql usando fetch tipado en TypeScript estricto.
 */
export async function graphqlRequest<
  TData,
  TVariables extends Record<string, unknown> = Record<string, never>,
>(
  query: string,
  variables?: TVariables,
  options?: GraphQLRequestOptions,
): Promise<TData> {
  const baseUrl = getApiBaseUrl()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-lang': 'es',
  }

  if (options?.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`
  }

  const response = await fetch(`${baseUrl}/graphql`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
    signal: options?.signal,
  })

  if (!response.ok) {
    throw new GraphQLRequestError({
      message: `El servidor respondió con estado HTTP ${response.status}.`,
      extensions: { code: `HTTP-${response.status}` },
    })
  }

  const payload = (await response.json()) as GraphQLResponse<TData>
  if (payload.errors && payload.errors.length > 0) {
    throw new GraphQLRequestError(payload.errors[0])
  }

  if (!payload.data) {
    throw new GraphQLRequestError({
      message: 'La respuesta GraphQL no devolvió datos.',
      extensions: { code: 'API-EMPTY' },
    })
  }

  return payload.data
}
