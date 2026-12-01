import { AlertOctagon, AlertTriangle, Info, X } from 'lucide-react'
import type { AppError, ErrorSeverity } from '../types/operational'

export interface HomologatedErrorAlertProps {
  error: AppError
  onAction?: () => void
  onDismiss?: () => void
  className?: string
}

const SEVERITY_STYLES: Record<
  ErrorSeverity,
  {
    container: string
    badge: string
    Icon: typeof AlertOctagon
  }
> = {
  error: {
    container: 'border-red-200 bg-red-50 text-red-900',
    badge: 'bg-[#7A1622] text-white',
    Icon: AlertOctagon,
  },
  warning: {
    container: 'border-amber-500/40 bg-amber-50 text-amber-950',
    badge: 'bg-amber-600 text-brand-white',
    Icon: AlertTriangle,
  },
  info: {
    container:
      'border-brand-secondary/40 bg-brand-secondary/10 text-brand-black',
    badge: 'bg-brand-secondary text-brand-white',
    Icon: Info,
  },
}

/**
 * Alerta estandarizada para errores del catálogo homologado ÁREA-NNN.
 */
export function HomologatedErrorAlert({
  error,
  onAction,
  onDismiss,
  className = '',
}: HomologatedErrorAlertProps) {
  const severity: ErrorSeverity = error.severity ?? 'error'
  const { container, badge, Icon } = SEVERITY_STYLES[severity]

  return (
    <div
      role="alert"
      className={`flex flex-col gap-2 rounded-lg border p-3.5 text-sm sm:flex-row sm:items-start sm:justify-between ${container} ${className}`}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-current" />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-xs font-bold tracking-wide ${badge}`}
            >
              {error.code}
            </span>
            {error.title && (
              <span className="font-semibold">{error.title}</span>
            )}
          </div>

          <p className="leading-snug">{error.message}</p>

          {error.traceId && (
            <p className="font-mono text-[11px] text-brand-silver">
              Referencia de seguimiento: {error.traceId}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 self-end sm:self-start">
        {error.actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="rounded-md border border-current/25 px-2.5 py-1 text-xs font-semibold transition-opacity hover:opacity-80"
          >
            {error.actionLabel}
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar alerta"
            className="rounded p-1 transition-opacity hover:opacity-70"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  )
}
