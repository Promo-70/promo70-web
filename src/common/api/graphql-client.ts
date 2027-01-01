import type { AppError, HomologatedErrorCode } from '../types/operational'

export interface GraphQLErrorDetails {
  field?: string
  reason?: 'REQUIRED' | 'INVALID' | string
  [key: string]: unknown
}

export interface GraphQLErrorExtensions {
  code?: string
  field?: string
  lockedUntil?: string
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
  /** Evita recursión al ejecutar refreshToken o logout. */
  skipAuthRefresh?: boolean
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
  readonly field?: string
  readonly lockedUntil?: string
  readonly details?: GraphQLErrorDetails
  readonly traceId?: string

  constructor(error: GraphQLFormattedError) {
    super(error.message)
    this.name = 'GraphQLRequestError'
    this.code = error.extensions?.code ?? 'API-500'
    this.field = error.extensions?.details?.field ?? error.extensions?.field
    this.lockedUntil =
      error.extensions?.lockedUntil ??
      (typeof error.extensions?.details?.lockedUntil === 'string'
        ? error.extensions.details.lockedUntil
        : undefined)
    this.details = error.extensions?.details
    this.traceId = error.extensions?.traceId
  }
}

const BACKOFFICE_STORAGE_KEY = 'karsys_backoffice_user'
export const SESSION_EXPIRED_NOTICE_KEY = 'karsys_session_expired_notice'
export const SESSION_EXPIRED_EVENT = 'karsys:session-expired'
export const SESSION_REFRESHED_EVENT = 'karsys:session-refreshed'
const SESSION_EXPIRED_MESSAGE =
  'Tu sesión ha expirado. Por favor, inicia sesión nuevamente.'
const SESSION_IDLE_MESSAGE =
  'Tu sesión expiró por inactividad (30 minutos). Inicia sesión nuevamente.'
const SESSION_REUSED_MESSAGE =
  'Tu sesión fue cerrada por seguridad (token reutilizado). Inicia sesión nuevamente.'

export interface SessionRefreshedDetail {
  accessToken: string
  refreshToken: string
  accessExpiresAt: number
  refreshExpiresAt: number
}

function getSessionExpiredMessage(reason?: string): string {
  if (reason === 'SESSION_IDLE') {
    return SESSION_IDLE_MESSAGE
  }
  if (reason === 'REUSED') {
    return SESSION_REUSED_MESSAGE
  }
  return SESSION_EXPIRED_MESSAGE
}

function isNonRefreshableAuthReason(reason?: string): boolean {
  return reason === 'SESSION_IDLE' || reason === 'REUSED'
}

let inflightRefreshPromise: Promise<string | null> | null = null

interface StoredSessionTokens {
  refreshToken?: string | null
  [key: string]: unknown
}

function readStoredRefreshToken(): string | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    const raw = window.sessionStorage.getItem(BACKOFFICE_STORAGE_KEY)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as StoredSessionTokens
    return typeof parsed.refreshToken === 'string' && parsed.refreshToken
      ? parsed.refreshToken
      : null
  } catch {
    return null
  }
}

function updateStoredTokens(detail: SessionRefreshedDetail): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    const raw = window.sessionStorage.getItem(BACKOFFICE_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as StoredSessionTokens
      window.sessionStorage.setItem(
        BACKOFFICE_STORAGE_KEY,
        JSON.stringify({ ...parsed, ...detail }),
      )
    }
    window.dispatchEvent(
      new CustomEvent<SessionRefreshedDetail>(SESSION_REFRESHED_EVENT, {
        detail,
      }),
    )
  } catch {
    // Ignora restricciones de almacenamiento.
  }
}

const SILENT_REFRESH_MUTATION = `
  mutation RefreshToken($token: String!) {
    refreshToken(token: $token) {
      accessToken
      expiresIn
      refreshToken
      refreshExpiresIn
    }
  }
`

interface SilentRefreshPayload {
  refreshToken: {
    accessToken: string
    expiresIn: number
    refreshToken: string
    refreshExpiresIn: number
  }
}

/**
 * Ejecuta una única rotación de refreshToken aunque fallen varias peticiones en paralelo.
 */
async function tryRefreshAccessToken(): Promise<string | null> {
  if (inflightRefreshPromise) {
    return inflightRefreshPromise
  }
  const currentRefreshToken = readStoredRefreshToken()
  if (!currentRefreshToken) {
    return null
  }

  inflightRefreshPromise = (async () => {
    try {
      const baseUrl = getApiBaseUrl()
      const response = await fetch(`${baseUrl}/graphql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-lang': 'es',
        },
        body: JSON.stringify({
          query: SILENT_REFRESH_MUTATION,
          variables: { token: currentRefreshToken },
        }),
      })
      if (!response.ok) {
        return null
      }
      const payload = (await response.json()) as GraphQLResponse<SilentRefreshPayload>
      const rotated = payload.data?.refreshToken
      if (payload.errors?.length || !rotated?.accessToken || !rotated?.refreshToken) {
        return null
      }
      const now = Date.now()
      updateStoredTokens({
        accessToken: rotated.accessToken,
        refreshToken: rotated.refreshToken,
        accessExpiresAt: now + rotated.expiresIn * 1000,
        refreshExpiresAt: now + rotated.refreshExpiresIn * 1000,
      })
      return rotated.accessToken
    } catch {
      return null
    } finally {
      inflightRefreshPromise = null
    }
  })()

  return inflightRefreshPromise
}

function isTokenExpiredError(code?: string, message?: string): boolean {
  if (code === 'UNAUTHENTICATED' || code === 'AUTH-401' || code === 'HTTP-401') {
    return true
  }
  return Boolean(
    message &&
      /token expired|jwt expired|session expired|invalid token/i.test(message),
  )
}

function handleExpiredBackofficeSession(message = SESSION_EXPIRED_MESSAGE): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.sessionStorage.removeItem(BACKOFFICE_STORAGE_KEY)
    window.sessionStorage.setItem(SESSION_EXPIRED_NOTICE_KEY, message)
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

function formatLockoutLocalTime(utcIso?: string): string | null {
  if (!utcIso) {
    return null
  }
  const date = new Date(utcIso)
  if (Number.isNaN(date.getTime())) {
    return null
  }
  return new Intl.DateTimeFormat('es-VE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

/**
 * Convierte errores GraphQL o de red al contrato AppError consumido por HomologatedErrorAlert (PL-04).
 */
export function toHomologatedAppError(
  error: unknown,
  fallbackMessage = 'No pudimos completar la operación. Intenta de nuevo más tarde.',
): AppError {
  if (error instanceof GraphQLRequestError) {
    const code = normalizeHomologatedCode(error.code)

    if (error.code === 'VAL-001') {
      return {
        code,
        title: 'Datos incompletos o inválidos',
        message:
          error.message ||
          (error.details?.reason === 'REQUIRED'
            ? 'Este campo es obligatorio.'
            : 'El valor indicado no es válido.'),
        traceId: error.traceId,
        severity: 'warning',
      }
    }
    if (error.code === 'CONFLICT') {
      return {
        code,
        title: 'Conflicto de registro',
        message:
          error.message ||
          'Ya existe un registro con esos datos o la operación entró en conflicto. Revisa e intenta de nuevo.',
        traceId: error.traceId,
        severity: 'warning',
      }
    }
    if (
      error.code === 'UNAUTHENTICATED' ||
      error.code === 'AUTH-401' ||
      isTokenExpiredError(error.code, error.message)
    ) {
      const reason = error.details?.reason
      const isSessionExpiration =
        isNonRefreshableAuthReason(reason) ||
        /expired|expirad|invalid token|jwt/i.test(error.message)

      if (isSessionExpiration) {
        return {
          code: 'AUTH-401',
          title: 'Sesión expirada',
          message: getSessionExpiredMessage(reason),
          traceId: error.traceId,
          severity: 'warning',
        }
      }

      return {
        code: 'AUTH-401',
        title: 'Credenciales inválidas',
        message: error.message,
        traceId: error.traceId,
        severity: 'error',
      }
    }
    if (error.code === 'ACCOUNT_LOCKED') {
      const localTime = formatLockoutLocalTime(error.lockedUntil)
      return {
        code: 'AUTH-403',
        title: 'Cuenta bloqueada',
        message: localTime
          ? `La cuenta está bloqueada por demasiados intentos fallidos. Intenta de nuevo a partir de las ${localTime}.`
          : 'La cuenta está bloqueada por demasiados intentos fallidos. Intenta más tarde.',
        traceId: error.traceId,
        severity: 'error',
      }
    }
    if (error.code === 'EMAIL_NOT_VERIFIED') {
      return {
        code: 'AUTH-403',
        title: 'Correo sin verificar',
        message:
          error.message ||
          'Tu correo electrónico aún no ha sido confirmado. Revisa tu bandeja de entrada o solicita un nuevo enlace de confirmación.',
        traceId: error.traceId,
        severity: 'warning',
      }
    }
    if (error.code === 'SERVICE_UNAVAILABLE') {
      return {
        code: 'NET-503',
        title: 'Servicio no disponible',
        message:
          'El servicio no está disponible temporalmente. Intenta más tarde.',
        traceId: error.traceId,
        severity: 'error',
      }
    }
    if (error.code === 'FORBIDDEN' || error.code === 'AUTH-403') {
      return {
        code,
        title: 'Autenticación o permisos requeridos',
        message:
          error.message || 'No tienes permiso para realizar esta acción.',
        traceId: error.traceId,
        severity: 'error',
      }
    }
    if (error.code === 'NOT_FOUND') {
      return {
        code,
        title: 'Registro no encontrado',
        message: error.message || 'El registro solicitado no existe.',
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
        ? 'No pudimos conectar con el servidor. Verifica tu conexión a internet e intenta de nuevo.'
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
        ? 'No pudimos conectar con el servidor. Verifica tu conexión a internet e intenta de nuevo.'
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

const inflightQueries = new Map<string, Promise<unknown>>()

function isReadOnlyQuery(query: string): boolean {
  return !/^\s*mutation\b/i.test(query)
}

/**
 * Ejecuta una consulta o mutación GraphQL contra /graphql usando fetch tipado en TypeScript estricto.
 * Deduplica automáticamente queries de solo lectura idénticas en vuelo (p. ej. StrictMode o componentes hermanos).
 */
export async function graphqlRequest<
  TData,
  TVariables extends Record<string, unknown> = Record<string, never>,
>(
  query: string,
  variables?: TVariables,
  options?: GraphQLRequestOptions,
): Promise<TData> {
  const canDedupe =
    isReadOnlyQuery(query) && !options?.signal && !options?.skipAuthRefresh

  if (canDedupe) {
    const key = `${options?.accessToken ?? ''}|${query}|${JSON.stringify(variables ?? {})}`
    const existing = inflightQueries.get(key)
    if (existing) {
      return existing as Promise<TData>
    }
    const promise = executeGraphqlRequest<TData, TVariables>(
      query,
      variables,
      options,
    ).finally(() => {
      inflightQueries.delete(key)
    })
    inflightQueries.set(key, promise)
    return promise
  }

  return executeGraphqlRequest<TData, TVariables>(query, variables, options)
}

async function executeGraphqlRequest<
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
    if (
      response.status === 401 &&
      options?.accessToken &&
      !options?.skipAuthRefresh
    ) {
      const nextToken = await tryRefreshAccessToken()
      if (nextToken) {
        return graphqlRequest<TData, TVariables>(query, variables, {
          ...options,
          accessToken: nextToken,
          skipAuthRefresh: true,
        })
      }
      handleExpiredBackofficeSession()
    }
    try {
      const errorPayload = (await response.json()) as GraphQLResponse<TData>
      if (errorPayload.errors && errorPayload.errors.length > 0) {
        throw new GraphQLRequestError(errorPayload.errors[0])
      }
    } catch (parseErr) {
      if (parseErr instanceof GraphQLRequestError) {
        throw parseErr
      }
      // Si el cuerpo no es JSON válido con errors[], caemos al error HTTP genérico.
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
    const reason = firstError.extensions?.details?.reason
    if (
      options?.accessToken &&
      isTokenExpiredError(firstError.extensions?.code, firstError.message)
    ) {
      if (!options?.skipAuthRefresh && !isNonRefreshableAuthReason(reason)) {
        const nextToken = await tryRefreshAccessToken()
        if (nextToken) {
          return graphqlRequest<TData, TVariables>(query, variables, {
            ...options,
            accessToken: nextToken,
            skipAuthRefresh: true,
          })
        }
      }
      const expiredMessage = getSessionExpiredMessage(reason)
      handleExpiredBackofficeSession(expiredMessage)
      throw new GraphQLRequestError({
        ...firstError,
        message: expiredMessage,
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
