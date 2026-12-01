import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import type {
  AiOriginStatus,
  PaymentVerificationStatus,
} from '../types/operational'

export interface AiStatusBadgeProps {
  status: AiOriginStatus
  confidence?: number
  className?: string
}

/**
 * Badge de distinción visual entre sugerencias generadas por IA y datos confirmados (RN-18).
 */
export function AiStatusBadge({
  status,
  confidence,
  className = '',
}: AiStatusBadgeProps) {
  if (status === 'AI_SUGGESTION') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-brand-secondary/30 bg-brand-secondary/10 px-2.5 py-0.5 text-xs font-semibold text-brand-secondary ${className}`}
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0" />
        <span>Sugerencia IA</span>
        {typeof confidence === 'number' && (
          <span className="tabular-nums opacity-85">
            ({Math.round(confidence * 100)}%)
          </span>
        )}
      </span>
    )
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-emerald-600/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ${className}`}
    >
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      <span>Confirmado</span>
    </span>
  )
}

export interface PaymentStatusBadgeProps {
  status: PaymentVerificationStatus
  className?: string
}

const PAYMENT_STATUS_CONFIG: Record<
  PaymentVerificationStatus,
  {
    label: string
    classes: string
    Icon: typeof Clock
  }
> = {
  REPORTED: {
    label: 'Pago Reportado',
    classes: 'border-amber-500/40 bg-amber-500/15 text-amber-800',
    Icon: Clock,
  },
  VERIFIED: {
    label: 'Pago Verificado',
    classes: 'border-emerald-600/30 bg-emerald-500/15 text-emerald-800',
    Icon: ShieldCheck,
  },
  OBSERVED: {
    label: 'Pago Observado',
    classes: 'border-brand-primary/40 bg-brand-primary/10 text-brand-primary',
    Icon: AlertCircle,
  },
}

/**
 * Badge para distinguir pagos reportados pendientes de conciliación vs pagos verificados (RN-07).
 */
export function PaymentStatusBadge({
  status,
  className = '',
}: PaymentStatusBadgeProps) {
  const { label, classes, Icon } = PAYMENT_STATUS_CONFIG[status]

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${classes} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  )
}
