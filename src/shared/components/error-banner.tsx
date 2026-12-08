import { AlertCircle, AlertTriangle, RefreshCw } from 'lucide-react'
import {
  normalizeAppError,
  parseCodedMessage,
  type NormalizedAppError,
} from '../utils/error-catalog'

interface ErrorBannerProps {
  /** Error crudo (`unknown`) o ya normalizado mediante `normalizeAppError`. */
  error: unknown
  /** Sobrescribe el título por defecto si la pantalla requiere contexto adicional. */
  title?: string
  /** Acción opcional de reintento para errores recuperables (red / servidor). */
  onRetry?: () => void
  /** Variante visual: `card` para estados de página/grilla, `inline` para formularios. */
  variant?: 'card' | 'inline'
  className?: string
}

/**
 * Componente homologado para presentar errores de API, red o negocio en toda la web (PL-04 / RNF-05).
 * Muestra siempre código normalizado (`ÁREA-NNN`), mensaje en español neutro y `traceId` si existe.
 */
export function ErrorBanner({
  error,
  title,
  onRetry,
  variant = 'inline',
  className = '',
}: ErrorBannerProps) {
  const normalized: NormalizedAppError =
    error !== null &&
    typeof error === 'object' &&
    'code' in error &&
    'title' in error &&
    'message' in error &&
    'severity' in error &&
    'retryable' in error
      ? (error as NormalizedAppError)
      : normalizeAppError(error)

  const displayTitle = title ?? normalized.title
  const Icon = normalized.severity === 'warning' ? AlertTriangle : AlertCircle
  // Solo mostrar códigos de flujo de negocio cortos (ej. PL-001); nunca códigos técnicos en inglés ni VAL-*
  const showCodeBadge = /^PL-\d{3}$/.test(normalized.code)
  const shortTraceId = normalized.traceId
    ? normalized.traceId.slice(0, 8)
    : undefined

  if (variant === 'card') {
    return (
      <div
        role="alert"
        data-error-code={normalized.code}
        className={`flex flex-col items-center justify-center gap-3 rounded-3xl border border-brand-primary/35 p-8 text-center sm:p-10 ${className}`}
        style={{
          backgroundColor: 'rgb(var(--brand-primary-rgb) / 0.05)',
        }}
      >
        <div
          className="flex h-12 w-12 items-center justify-center rounded-full text-brand-primary"
          style={{
            backgroundColor: 'rgb(var(--brand-primary-rgb) / 0.1)',
          }}
        >
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>

        {showCodeBadge ? (
          <span className="inline-flex items-center rounded-md bg-brand-primary/10 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            {normalized.code}
          </span>
        ) : null}

        <div className="space-y-1">
          <p className="text-sm font-bold text-brand-black">{displayTitle}</p>
          <p className="max-w-md text-xs leading-relaxed text-brand-black/75">
            {normalized.message}
          </p>
        </div>

        {shortTraceId ? (
          <p className="font-mono text-[11px] text-brand-silver">
            Referencia: {shortTraceId}
          </p>
        ) : null}

        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-1 inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-5 py-2 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
          >
            <span className="inline-flex skew-x-12 items-center gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Reintentar
            </span>
          </button>
        ) : null}
      </div>
    )
  }

  return (
    <div
      role="alert"
      data-error-code={normalized.code}
      className={`rounded-2xl border border-brand-primary/35 px-4 py-3 text-xs text-brand-black ${className}`}
      style={{
        backgroundColor: 'rgb(var(--brand-primary-rgb) / 0.06)',
      }}
    >
      <div className="flex items-start gap-2.5">
        <Icon
          className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {showCodeBadge ? (
              <span className="inline-flex items-center rounded bg-brand-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-brand-primary">
                {normalized.code}
              </span>
            ) : null}
            <p className="font-bold text-brand-primary">{displayTitle}</p>
          </div>
          <p className="leading-relaxed text-brand-black/80">
            {normalized.message}
          </p>
          {shortTraceId ? (
            <p className="font-mono text-[10px] text-brand-silver">
              Referencia: {shortTraceId}
            </p>
          ) : null}
        </div>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-brand-primary/40 px-2.5 py-1 text-[11px] font-bold text-brand-primary hover:bg-brand-primary hover:text-brand-white"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            Reintentar
          </button>
        ) : null}
      </div>
    </div>
  )
}

interface FieldErrorProps {
  message?: string
  id?: string
}

/**
 * Mensaje homologado de error de campo para formularios.
 * Muestra solo el texto claro en español al usuario y conserva el código en `data-error-code`.
 */
export function FieldError({ message, id }: FieldErrorProps) {
  if (!message) {
    return null
  }
  const parsed = parseCodedMessage(message)
  return (
    <p
      id={id}
      role="alert"
      data-error-code={parsed.code}
      className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-brand-primary"
    >
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{parsed.text}</span>
    </p>
  )
}
