import type { AvailabilityStatus } from '../types/domain'

interface AvailabilityBadgeProps {
  status: AvailabilityStatus
}

const STATUS_STYLES: Record<
  AvailabilityStatus,
  { label: string; className: string }
> = {
  DISPONIBLE: {
    label: 'Disponible',
    className:
      'border-brand-secondary/30 bg-brand-secondary/10 text-brand-secondary',
  },
  POCAS_UNIDADES: {
    label: 'Pocas unidades',
    className:
      'border-amber-500/40 bg-amber-500/10 text-amber-700',
  },
  AGOTADO: {
    label: 'Agotado',
    className:
      'border-brand-silver/40 bg-brand-silver/15 text-brand-black/70',
  },
}

/**
 * Muestra únicamente el estado de disponibilidad autorizado para clientes (RN-19),
 * sin revelar existencias exactas ni ubicaciones físicas de almacén.
 */
export function AvailabilityBadge({ status }: AvailabilityBadgeProps) {
  const config = STATUS_STYLES[status]
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${config.className}`}
    >
      {config.label}
    </span>
  )
}
