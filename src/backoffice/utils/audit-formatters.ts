import type { BackendAuditLog } from '../../common/api/domains/audit-api'

export const AUDIT_ACTION_OPTIONS: ReadonlyArray<{
  value: string
  label: string
}> = [
  { value: 'CREATE', label: 'Creación' },
  { value: 'UPDATE', label: 'Actualización' },
  { value: 'DELETE', label: 'Eliminación' },
  { value: 'APPROVE', label: 'Aprobación' },
  { value: 'REJECT', label: 'Rechazo' },
  { value: 'CANCEL', label: 'Anulación' },
  { value: 'LOGIN', label: 'Inicio de sesión' },
  { value: 'LOGOUT', label: 'Cierre de sesión' },
  { value: 'IMPORT', label: 'Importación' },
  { value: 'RECEIVE', label: 'Recepción' },
]

export const AUDIT_ENTITY_OPTIONS: ReadonlyArray<{
  value: string
  label: string
}> = [
  { value: 'Product', label: 'Repuesto / Producto' },
  { value: 'Purchase', label: 'Orden de compra' },
  { value: 'StockPicking', label: 'Movimiento de inventario' },
  { value: 'Sale', label: 'Venta' },
  { value: 'Payment', label: 'Pago' },
  { value: 'Invoice', label: 'Comprobante' },
  { value: 'Partner', label: 'Cliente / Proveedor' },
  { value: 'User', label: 'Usuario' },
  { value: 'Role', label: 'Rol' },
  { value: 'Rate', label: 'Tasa de cambio' },
  { value: 'SystemParameter', label: 'Parámetro del sistema' },
  { value: 'RepositionRule', label: 'Regla de reposición' },
]

const ACTION_LABEL_MAP = new Map(
  AUDIT_ACTION_OPTIONS.map((item) => [item.value, item.label]),
)
const ENTITY_LABEL_MAP = new Map(
  AUDIT_ENTITY_OPTIONS.map((item) => [item.value, item.label]),
)

export const MAX_AUDIT_RANGE_DAYS = 31

export function getAuditActionLabel(action: string): string {
  return ACTION_LABEL_MAP.get(action.toUpperCase()) ?? action
}

export function getAuditEntityLabel(entityName: string): string {
  return ENTITY_LABEL_MAP.get(entityName) ?? entityName
}

export function getAuditActionBadgeClass(action: string): string {
  switch (action.toUpperCase()) {
    case 'CREATE':
    case 'APPROVE':
    case 'RECEIVE':
      return 'bg-emerald-50 text-emerald-700'
    case 'UPDATE':
    case 'IMPORT':
      return 'bg-sky-50 text-sky-700'
    case 'REJECT':
    case 'CANCEL':
    case 'DELETE':
      return 'bg-red-50 text-red-700'
    default:
      return 'bg-slate-100 text-slate-700'
  }
}

export function formatAuditDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function toDateInputValue(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getDefaultAuditDateRange(): { from: string; to: string } {
  const to = new Date()
  const from = new Date(to)
  from.setDate(to.getDate() - 6)
  return {
    from: toDateInputValue(from),
    to: toDateInputValue(to),
  }
}

export function validateAuditDateRange(
  from: string,
  to: string,
): { from?: string; to?: string } {
  const errors: { from?: string; to?: string } = {}
  if (!from) {
    errors.from = 'Este campo es obligatorio.'
  }
  if (!to) {
    errors.to = 'Este campo es obligatorio.'
  }
  if (!from || !to) {
    return errors
  }

  const fromDate = new Date(`${from}T00:00:00.000Z`)
  const toDate = new Date(`${to}T23:59:59.999Z`)
  if (Number.isNaN(fromDate.getTime())) {
    errors.from = 'La fecha inicial no es válida.'
  }
  if (Number.isNaN(toDate.getTime())) {
    errors.to = 'La fecha final no es válida.'
  }
  if (errors.from || errors.to) {
    return errors
  }

  if (fromDate.getTime() > toDate.getTime()) {
    errors.to = 'La fecha final debe ser igual o posterior a la fecha inicial.'
    return errors
  }

  const diffDays =
    Math.floor((toDate.getTime() - fromDate.getTime()) / 86_400_000) + 1
  if (diffDays > MAX_AUDIT_RANGE_DAYS) {
    errors.to = `El rango máximo permitido es de ${MAX_AUDIT_RANGE_DAYS} días.`
  }

  return errors
}

export interface AuditDiffRow {
  key: string
  oldText: string
  newText: string
  changed: boolean
}

function formatJsonValue(value: unknown): string {
  if (value === undefined) {
    return '—'
  }
  if (value === null) {
    return 'Vacío'
  }
  if (typeof value === 'boolean') {
    return value ? 'Sí' : 'No'
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value)
  }
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

export function buildAuditDiffRows(log: BackendAuditLog): AuditDiffRow[] {
  const oldObj = log.oldValues ?? {}
  const newObj = log.newValues ?? {}
  const keys = Array.from(
    new Set([...Object.keys(oldObj), ...Object.keys(newObj)]),
  ).sort((a, b) => a.localeCompare(b))

  return keys.map((key) => {
    const oldVal = oldObj[key]
    const newVal = newObj[key]
    const oldText = formatJsonValue(oldVal)
    const newText = formatJsonValue(newVal)
    return {
      key,
      oldText,
      newText,
      changed: oldText !== newText,
    }
  })
}

export function summarizeAuditRow(log: BackendAuditLog): string {
  if (log.reason?.trim()) {
    return log.reason.trim()
  }
  const diffRows = buildAuditDiffRows(log)
  const changedKeys = diffRows.filter((row) => row.changed).map((row) => row.key)
  if (changedKeys.length === 0) {
    return 'Sin cambios de datos registrados'
  }
  if (changedKeys.length <= 3) {
    return `Campos: ${changedKeys.join(', ')}`
  }
  return `${changedKeys.length} campos actualizados`
}
