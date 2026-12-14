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

const BACKOFFICE_STORAGE_KEY = 'karsys_backoffice_user'
export const SESSION_EXPIRED_NOTICE_KEY = 'karsys_session_expired_notice'
export const SESSION_EXPIRED_EVENT = 'karsys:session-expired'
const SESSION_EXPIRED_MESSAGE =
  'Tu sesión ha expirado. Por favor, inicia sesión nuevamente.'

function isTokenExpiredError(code?: string, message?: string): boolean {
  if (code === 'UNAUTHENTICATED' || code === 'AUTH-401' || code === 'HTTP-401') {
    return true
  }
  return Boolean(
    message &&
      /token expired|jwt expired|session expired|invalid token/i.test(message),
  )
}

function handleExpiredBackofficeSession(): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.sessionStorage.removeItem(BACKOFFICE_STORAGE_KEY)
    window.sessionStorage.setItem(
      SESSION_EXPIRED_NOTICE_KEY,
      'Tu sesión ha expirado. Inicia sesión nuevamente.',
    )
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT))
  } catch {
    // Ignora restricciones de almacenamiento en entornos restringidos.
  }

  if (
    window.location.pathname.startsWith('/admin') &&
    window.location.pathname !== '/admin/login'
  ) {
    window.location.replace('/admin/login')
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
    if (isTokenExpiredError(error.code, error.message)) {
      return {
        code: 'AUTH-401',
        title: 'Sesión expirada',
        message: SESSION_EXPIRED_MESSAGE,
        traceId: error.traceId,
        severity: 'warning',
      }
    }
    if (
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
    if (response.status === 401 && options?.accessToken) {
      handleExpiredBackofficeSession()
    }
    throw new GraphQLRequestError({
      message:
        response.status === 401
          ? SESSION_EXPIRED_MESSAGE
          : `El servidor respondió con estado HTTP ${response.status}.`,
      extensions: {
        code: response.status === 401 ? 'AUTH-401' : `HTTP-${response.status}`,
      },
    })
  }

  const payload = (await response.json()) as GraphQLResponse<TData>
  if (payload.errors && payload.errors.length > 0) {
    const firstError = payload.errors[0]
    if (
      options?.accessToken &&
      isTokenExpiredError(firstError.extensions?.code, firstError.message)
    ) {
      handleExpiredBackofficeSession()
      throw new GraphQLRequestError({
        ...firstError,
        message: SESSION_EXPIRED_MESSAGE,
        extensions: {
          ...firstError.extensions,
          code: 'AUTH-401',
        },
      })
    }
    throw new GraphQLRequestError(firstError)
  }

  if (!payload.data) {
    throw new GraphQLRequestError({
      message: 'La respuesta GraphQL no devolvió datos.',
      extensions: { code: 'API-EMPTY' },
    })
  }

  return payload.data
}
