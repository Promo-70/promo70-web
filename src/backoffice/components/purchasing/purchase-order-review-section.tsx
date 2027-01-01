import {
  CheckCircle2,
  Clock,
  History,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { fetchMyPermissions } from '../../../common/api/domains/rbac-api'
import {
  approvePurchaseOrder,
  rejectPurchaseOrder,
  type BackendPurchaseOrderDetail,
} from '../../../common/api/domains/purchasing-api'
import { toHomologatedAppError } from '../../../common/api/graphql-client'
import { HomologatedErrorAlert } from '../../../common/components/homologated-error-alert'
import type { AppError } from '../../../common/types/operational'
import { formatUsd } from '../../../common/utils/currency'

type ReviewAction = 'APPROVE' | 'REJECT'

const HISTORY_ACTION_LABELS: Record<string, string> = {
  CREATE: 'Orden creada',
  APPROVE: 'Orden aprobada',
  REJECT: 'Orden rechazada',
  CANCEL: 'Orden cancelada',
  RECEIVE: 'Mercancía recibida',
  PARTIAL_RECEIVE: 'Recepción parcial',
  UPDATE: 'Orden actualizada',
}

function formatDateTime(iso: string): string {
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

function getHistoryActionLabel(action: string): string {
  return HISTORY_ACTION_LABELS[action.toUpperCase()] ?? 'Movimiento registrado'
}

export interface PurchaseOrderReviewSectionProps {
  order: BackendPurchaseOrderDetail
  accessToken: string | null
  onReviewed: (message: string) => Promise<void>
}

/**
 * Muestra la decisión de aprobación o rechazo para órdenes pendientes
 * y el historial auditable de acciones de la orden.
 */
export function PurchaseOrderReviewSection({
  order,
  accessToken,
  onReviewed,
}: PurchaseOrderReviewSectionProps) {
  const [reason, setReason] = useState('')
  const [pendingAction, setPendingAction] = useState<ReviewAction | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<AppError | null>(null)
  const [canApprove, setCanApprove] = useState<boolean | null>(null)

  useEffect(() => {
    if (!accessToken || order.status !== 'PENDING_APPROVAL') {
      return
    }
    let cancelled = false
    void fetchMyPermissions({ accessToken })
      .then((perms) => {
        if (!cancelled) {
          setCanApprove(
            perms.includes('purchasing.order.approve') ||
              perms.includes('purchasing.*') ||
              perms.includes('*'),
          )
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCanApprove(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [accessToken, order.status])

  const isPendingApproval = order.status === 'PENDING_APPROVAL'

  const handleRequestAction = (action: ReviewAction) => {
    setError(null)
    if (!reason.trim()) {
      setError({
        code: 'VAL-001',
        title: 'Motivo obligatorio',
        message:
          action === 'REJECT'
            ? 'Indica el motivo del rechazo antes de confirmar.'
            : 'Indica la observación o motivo de aprobación antes de confirmar.',
        severity: 'warning',
      })
      return
    }
    setPendingAction(action)
  }

  const handleConfirmAction = async () => {
    if (!pendingAction) return
    if (!accessToken) {
      setError({
        code: 'AUTH-401',
        title: 'Sesión requerida',
        message: 'Inicia sesión para aprobar o rechazar órdenes de compra.',
        severity: 'warning',
      })
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      if (pendingAction === 'APPROVE') {
        await approvePurchaseOrder({
          publicId: order.publicId,
          reason,
          accessToken,
        })
        setReason('')
        setPendingAction(null)
        await onReviewed(`Orden ${order.orderNumber} aprobada correctamente.`)
      } else {
        await rejectPurchaseOrder({
          publicId: order.publicId,
          reason,
          accessToken,
        })
        setReason('')
        setPendingAction(null)
        await onReviewed(`Orden ${order.orderNumber} rechazada correctamente.`)
      }
    } catch (err: unknown) {
      setPendingAction(null)
      setError(
        toHomologatedAppError(
          err,
          pendingAction === 'APPROVE'
            ? 'No tienes autorización o no se pudo aprobar esta orden.'
            : 'No se pudo rechazar esta orden de compra.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Bloque de decisión (solo órdenes pendientes de aprobación) */}
      {isPendingApproval && canApprove === false && (
        <div className="no-print rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-xs text-amber-900">
          Esta orden está pendiente de autorización por gerencia o un responsable autorizado.
        </div>
      )}

      {isPendingApproval && canApprove === true && (
        <section className="no-print space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7A1622]" />
            <div>
              <h4 className="text-xs font-bold text-slate-900">
                Decisión de autorización
              </h4>
              <p className="text-[11px] text-slate-600">
                Revisa proveedor, repuestos, cantidades, costo estimado y
                justificación antes de aprobar o rechazar.
              </p>
            </div>
          </div>

          {error && (
            <HomologatedErrorAlert
              error={error}
              onDismiss={() => setError(null)}
            />
          )}

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-700">
              Motivo u observación (obligatorio)
            </span>
            <textarea
              rows={2}
              value={reason}
              disabled={submitting || pendingAction !== null}
              onChange={(e) => {
                setReason(e.target.value)
                if (error) setError(null)
              }}
              placeholder="Ej. Precio acordado con el proveedor / Precio por encima del mercado..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none transition-colors focus:border-[#7A1622] disabled:bg-slate-100"
            />
          </label>

          {pendingAction ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
              <p className="font-medium text-slate-800">
                ¿Confirmas{' '}
                <strong>
                  {pendingAction === 'APPROVE' ? 'aprobar' : 'rechazar'}
                </strong>{' '}
                la orden <strong>{order.orderNumber}</strong> por{' '}
                <strong className="font-mono">
                  {formatUsd(order.totalUsd)}
                </strong>
                ?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setPendingAction(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmAction()}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-semibold text-white disabled:opacity-60 ${
                    pendingAction === 'APPROVE'
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-red-700 hover:bg-red-800'
                  }`}
                >
                  {submitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {pendingAction === 'APPROVE'
                    ? 'Confirmar aprobación'
                    : 'Confirmar rechazo'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => handleRequestAction('REJECT')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
              >
                <XCircle className="h-4 w-4" />
                <span>Rechazar orden</span>
              </button>
              <button
                type="button"
                onClick={() => handleRequestAction('APPROVE')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Aprobar orden</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* Historial de la orden */}
      <section className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#7A1622]" />
          <h4 className="text-xs font-bold text-slate-900">
            Historial de la orden
          </h4>
        </div>

        {order.history.length === 0 ? (
          <p className="text-xs text-slate-500">
            Aún no hay movimientos registrados para esta orden.
          </p>
        ) : (
          <ol className="space-y-2">
            {order.history.map((entry, idx) => (
              <li
                key={`${entry.action}-${entry.createdAt}-${idx}`}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-slate-900">
                    {getHistoryActionLabel(entry.action)}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Responsable:{' '}
                    <span className="font-medium text-slate-800">
                      {entry.username?.trim() || 'Sistema'}
                    </span>
                  </p>
                  {entry.reason && (
                    <p className="text-[11px] text-slate-600">
                      Motivo: <span className="text-slate-800">{entry.reason}</span>
                    </p>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-[11px] text-slate-500">
                  <Clock className="h-3 w-3" />
                  {formatDateTime(entry.createdAt)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}