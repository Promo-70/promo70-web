import { GraphqlClientError } from '../api/graphql-client'

/**
 * Severidad visual para la presentación homologada de errores (PL-04 / RNF-05).
 */
export type ErrorSeverity = 'error' | 'warning'

/**
 * Estructura homologada de error que consume toda la interfaz web de Karsys.
 */
export interface NormalizedAppError {
  code: string
  title: string
  message: string
  field?: string
  traceId?: string
  severity: ErrorSeverity
  retryable: boolean
}

interface CatalogErrorEntry {
  title: string
  defaultMessage: string
  severity: ErrorSeverity
  retryable: boolean
}

/**
 * Catálogo central de códigos de error (ÁREA-NNN y códigos estándar GraphQL de promo70-backend).
 */
const ERROR_CATALOG: Record<string, CatalogErrorEntry> = {
  'VAL-001': {
    title: 'Dato obligatorio o inválido',
    defaultMessage: 'Revisa los campos obligatorios antes de continuar.',
    severity: 'warning',
    retryable: false,
  },
  'VAL-002': {
    title: 'Formato o regla de validación',
    defaultMessage: 'El dato ingresado no cumple con los requisitos mínimos.',
    severity: 'warning',
    retryable: false,
  },
  'AUTH-401': {
    title: 'Credenciales inválidas',
    defaultMessage: 'Usuario o contraseña incorrectos.',
    severity: 'error',
    retryable: false,
  },
  'AUTH-403': {
    title: 'Acceso no autorizado',
    defaultMessage: 'No tienes permisos para realizar esta acción.',
    severity: 'error',
    retryable: false,
  },
  'AUTH-423': {
    title: 'Cuenta bloqueada temporalmente',
    defaultMessage:
      'Tu cuenta está bloqueada temporalmente por varios intentos fallidos. Intenta más tarde.',
    severity: 'warning',
    retryable: false,
  },
  UNAUTHENTICATED: {
    title: 'Sesión requerida',
    defaultMessage: 'Inicia sesión para completar esta operación.',
    severity: 'warning',
    retryable: false,
  },
  FORBIDDEN: {
    title: 'Acceso restringido',
    defaultMessage: 'No cuentas con permisos suficientes para esta operación.',
    severity: 'error',
    retryable: false,
  },
  NOT_FOUND: {
    title: 'Registro no encontrado',
    defaultMessage: 'El recurso solicitado no existe o fue desactivado.',
    severity: 'warning',
    retryable: false,
  },
  CONFLICT: {
    title: 'Conflicto de datos',
    defaultMessage: 'Ya existe un registro con los mismos datos.',
    severity: 'warning',
    retryable: false,
  },
  DATABASE_ERROR: {
    title: 'Servicio temporalmente no disponible',
    defaultMessage:
      'No pudimos cargar la información en este momento. Intenta nuevamente en unos segundos.',
    severity: 'error',
    retryable: true,
  },
  INTERNAL_SERVER_ERROR: {
    title: 'Servicio temporalmente no disponible',
    defaultMessage:
      'No pudimos conectar con el servidor en este momento. Intenta nuevamente en unos segundos.',
    severity: 'error',
    retryable: true,
  },
  'PL-001': {
    title: 'Sin conexión con el servidor',
    defaultMessage:
      'No pudimos comunicarnos con el servidor. Verifica tu conexión a internet e intenta de nuevo.',
    severity: 'error',
    retryable: true,
  },
  'IA-001': {
    title: 'Asistente IA no disponible',
    defaultMessage:
      'El asistente no respondió a tiempo. Puedes seguir usando la búsqueda convencional sin interrupciones.',
    severity: 'warning',
    retryable: true,
  },
  'SE-002': {
    title: 'Sin disponibilidad suficiente',
    defaultMessage:
      'El repuesto solicitado no cuenta con disponibilidad suficiente en este momento.',
    severity: 'warning',
    retryable: false,
  },
  'SC-001': {
    title: 'Cambio de tarifa o vigencia',
    defaultMessage:
      'El precio o la tasa BCV vigente cambió. Revisa y confirma antes de continuar.',
    severity: 'warning',
    retryable: false,
  },
}

const DEFAULT_ERROR_ENTRY: CatalogErrorEntry = {
  title: 'No se pudo completar la operación',
  defaultMessage:
    'Ocurrió un inconveniente inesperado. Intenta nuevamente en unos momentos.',
  severity: 'error',
  retryable: true,
}

const CODE_PREFIX_REGEX = /^([A-Z]{2,6}-\d{3}|[A-Z_]{4,24}):\s*(.+)$/

function isNetworkFailure(error: unknown): boolean {
  if (error instanceof TypeError) {
    const msg = error.message.toLowerCase()
    return (
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('load failed') ||
      msg.includes('network request failed')
    )
  }
  return false
}

/**
 * Extrae el código y el texto limpio de un mensaje de validación con prefijo `ÁREA-NNN: ...`.
 */
export function parseCodedMessage(rawMessage: string): {
  code: string
  text: string
} {
  const trimmed = rawMessage.trim()
  const match = CODE_PREFIX_REGEX.exec(trimmed)
  if (match) {
    return {
      code: match[1],
      text: match[2].trim(),
    }
  }
  return {
    code: 'VAL-001',
    text: trimmed,
  }
}

/**
 * Normaliza cualquier error (GraphQL, red, validación o genérico) al contrato
 * homologado de presentación de errores en web (PL-04 / RNF-05).
 */
export function normalizeAppError(error: unknown): NormalizedAppError {
  if (typeof error === 'string' && error.trim().length > 0) {
    const parsed = parseCodedMessage(error)
    const entry = ERROR_CATALOG[parsed.code] ?? DEFAULT_ERROR_ENTRY
    return {
      code: parsed.code,
      title: entry.title,
      message: parsed.text || entry.defaultMessage,
      severity: entry.severity,
      retryable: entry.retryable,
    }
  }

  if (error instanceof GraphqlClientError) {
    const code = error.code ?? (error.status && error.status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'PL-001')
    const entry = ERROR_CATALOG[code] ?? DEFAULT_ERROR_ENTRY
    const rawField = error.details?.field
    const field = typeof rawField === 'string' ? rawField : undefined
    const isTechnicalEnglish =
      /prisma|invocation|column .* does not exist/i.test(error.message)
    const cleanMessage = parseCodedMessage(error.message).text

    return {
      code,
      title: entry.title,
      message:
        !isTechnicalEnglish && cleanMessage.length > 0
          ? cleanMessage
          : entry.defaultMessage,
      field,
      traceId: error.traceId,
      severity: entry.severity,
      retryable: entry.retryable,
    }
  }

  if (isNetworkFailure(error)) {
    const entry = ERROR_CATALOG['PL-001']
    return {
      code: 'PL-001',
      title: entry.title,
      message: entry.defaultMessage,
      severity: entry.severity,
      retryable: true,
    }
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    const parsed = parseCodedMessage(error.message)
    if (CODE_PREFIX_REGEX.test(error.message.trim())) {
      const entry = ERROR_CATALOG[parsed.code] ?? DEFAULT_ERROR_ENTRY
      return {
        code: parsed.code,
        title: entry.title,
        message: parsed.text,
        severity: entry.severity,
        retryable: entry.retryable,
      }
    }
    return {
      code: 'PL-001',
      title: DEFAULT_ERROR_ENTRY.title,
      message: error.message,
      severity: 'error',
      retryable: true,
    }
  }

  return {
    code: 'PL-001',
    title: DEFAULT_ERROR_ENTRY.title,
    message: DEFAULT_ERROR_ENTRY.defaultMessage,
    severity: 'error',
    retryable: true,
  }
}
