import {
  AlertTriangle,
  ArrowRight,
  Clock,
  DollarSign,
  Truck,
  Wallet,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { PaymentStatusBadge } from '../../common/components/status-badges'
import {
  convertUsdToVes,
  formatUsd,
  formatVes,
} from '../../common/utils/currency'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import { ROLE_LABELS } from '../data/navigation'
import { computeSellableStock } from '../utils/inventory'

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? `1 ${singular}` : `${count} ${plural}`
}

/**
 * Pantalla de Dashboard Ejecutivo y Operativo (/admin) conectado al estado compartido.
 */
export function AdminDashboardPage() {
  const { user, bcvRate } = useBackofficeAuth()
  const { dailySalesUsd, payments, orders, stockRows } = useBackofficeData()

  const dailySalesVes = convertUsdToVes(dailySalesUsd, bcvRate.rate)

  const pendingPayments = payments.filter((p) => p.status === 'REPORTED')
  const activeReservations = orders.filter(
    (o) => o.reservationMinutesLeft > 0 && o.status !== 'DESPACHADO',
  )
  const readyForDispatch = orders.filter(
    (o) => o.status === 'LISTO_PICKING' || o.status === 'EN_PREPARACION',
  )
  const criticalStockCount = stockRows.filter(
    (row) => computeSellableStock(row) <= row.reorderPoint,
  ).length

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard Ejecutivo y Operativo
          </h1>
          {user && (
            <p className="mt-0.5 text-sm text-slate-600">
              Sesión activa como{' '}
              <span className="font-semibold text-slate-900">
                {ROLE_LABELS[user.role]}
              </span>
            </p>
          )}
        </div>
      </div>

      {/* 4 KPIs superiores */}
      <section
        aria-label="Indicadores clave del día"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Ventas del día
            </p>
            <span className="rounded-lg bg-[#0D9488]/10 p-2 text-[#0D9488]">
              <DollarSign className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 space-y-1">
            <p className="text-2xl font-bold tabular-nums text-slate-900">
              {formatUsd(dailySalesUsd)}
            </p>
            <p className="text-sm font-semibold tabular-nums text-[#0D9488]">
              {formatVes(dailySalesVes)}
            </p>
          </div>
        </div>

        <Link
          to="/admin/finanzas/caja"
          className="group cursor-pointer rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-[#7A1622]/60 hover:shadow"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pagos por conciliar
            </p>
            <span className="rounded-lg bg-[#7A1622]/10 p-2 text-[#7A1622]">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-[#7A1622]">
            {pluralize(pendingPayments.length, 'reporte', 'reportes')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pendientes de verificación bancaria (RN-07)
          </p>
        </Link>

        <Link
          to="/admin/ventas/pedidos"
          className="group cursor-pointer rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-[#0D9488]/60 hover:shadow"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Reservas activas
            </p>
            <span className="rounded-lg bg-[#0D9488]/10 p-2 text-[#0D9488]">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
            {pluralize(activeReservations.length, 'reserva', 'reservas')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pedidos con retención temporal de stock
          </p>
        </Link>

        <Link
          to="/admin/inventario/compras"
          className="group cursor-pointer rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-[#7A1622]/60 hover:shadow"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Alertas de stock
            </p>
            <span className="rounded-lg bg-amber-50 p-2 text-amber-700">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
            {pluralize(
              criticalStockCount,
              'producto bajo de stock',
              'productos bajos de stock',
            )}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            En o por debajo del punto de reorden
          </p>
        </Link>
      </section>

      {/* Dos listas resumidas de acción inmediata */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[#7A1622]" />
              <h2 className="text-sm font-bold text-slate-900">
                Pagos pendientes por conciliar
              </h2>
            </div>
            <Link
              to="/admin/finanzas/caja"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A1622] hover:underline"
            >
              <span>Ir a Caja</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <ul className="divide-y divide-slate-100 pt-2">
            {pendingPayments.map((payment) => (
              <li
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {payment.customerName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {payment.orderNumber} · {payment.method} · Ref.{' '}
                    <span className="font-mono font-semibold">
                      {payment.reference}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <PaymentStatusBadge status={payment.status} />
                  <div className="text-right tabular-nums">
                    <p className="font-bold text-slate-900">
                      {formatUsd(payment.reportedUsd)}
                    </p>
                    <p className="text-[11px] font-semibold text-[#0D9488]">
                      {formatVes(
                        convertUsdToVes(payment.reportedUsd, bcvRate.rate),
                      )}
                    </p>
                  </div>
                </div>
              </li>
            ))}

            {pendingPayments.length === 0 && (
              <li className="py-6 text-center text-xs text-slate-500">
                Todos los pagos reportados han sido conciliados.
              </li>
            )}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-[#0D9488]" />
              <h2 className="text-sm font-bold text-slate-900">
                Pedidos listos para despacho
              </h2>
            </div>
            <Link
              to="/admin/ventas/pedidos"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A1622] hover:underline"
            >
              <span>Ir a Despacho</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <ul className="divide-y divide-slate-100 pt-2">
            {readyForDispatch.map((order) => (
              <li
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {order.orderNumber} · {order.customerName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {order.channel} ·{' '}
                    {pluralize(order.items.length, 'ítem', 'ítems')} para
                    picking
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <PaymentStatusBadge status={order.paymentStatus} />
                  <div className="text-right tabular-nums">
                    <p className="font-bold text-slate-900">
                      {formatUsd(order.totalUsd)}
                    </p>
                    <p className="text-[11px] font-semibold text-[#0D9488]">
                      {formatVes(convertUsdToVes(order.totalUsd, bcvRate.rate))}
                    </p>
                  </div>
                </div>
              </li>
            ))}

            {readyForDispatch.length === 0 && (
              <li className="py-6 text-center text-xs text-slate-500">
                No hay pedidos pendientes de picking o despacho.
              </li>
            )}
          </ul>
        </div>
      </section>
    </div>
  )
}
