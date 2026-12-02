import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { HomologatedErrorAlert } from '../../common/components/homologated-error-alert'
import { PaymentStatusBadge } from '../../common/components/status-badges'
import type {
  AppError,
  PaymentVerificationStatus,
} from '../../common/types/operational'
import {
  convertUsdToVes,
  formatBcvRate,
  formatUsd,
  formatVes,
} from '../../common/utils/currency'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import type { ReportedPayment } from '../types/finance'

type CashierTab = 'CONCILIACION' | 'ARQUEO' | 'BCV'
type PaymentFilter = 'ALL' | PaymentVerificationStatus
type CashierPageSize = 10 | 20 | 50
const CASHIER_PAGE_SIZES: ReadonlyArray<CashierPageSize> = [10, 20, 50]

interface ShiftClosingReceipt {
  closingNumber: string
  closedAt: string
  responsible: string
  consolidatedUsd: string
  consolidatedVes: string
  countedCashUsd: string
  differenceFormatted: string
  isBalanced: boolean
  notes: string
}

const OBSERVATION_REASONS = [
  'Referencia no localizada',
  'Monto incompleto',
  'Comprobante ilegible',
] as const

const PAYMENT_FILTERS: ReadonlyArray<{
  value: PaymentFilter
  label: string
}> = [
  { value: 'ALL', label: 'Todos' },
  { value: 'REPORTED', label: 'Por Verificar' },
  { value: 'OBSERVED', label: 'Observados' },
  { value: 'VERIFIED', label: 'Verificados' },
]

const EXPECTED_CASH_USD = 1240.0

function formatSignedUsdDifference(diff: number): string {
  const absFormatted = Math.abs(diff).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  if (Math.abs(diff) < 0.005) {
    return '$0.00'
  }
  return diff < 0 ? `-$${absFormatted}` : `+$${absFormatted}`
}

function createShiftClosingStamp(): { closingNumber: string; closedAt: string } {
  const now = new Date()
  return {
    closingNumber: `Z-${now.getFullYear()}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`,
    closedAt: now.toLocaleString('es-VE'),
  }
}

/**
 * Pantalla BO-05: Caja, Conciliación de Pagos y Tasas de Cambio BCV (/admin/finanzas/caja).
 */
export function CashierPage() {
  const { bcvRate, user } = useBackofficeAuth()
  const {
    payments,
    bcvHistory,
    offlineConflicts,
    approvePayment,
    observePayment,
    updateManualBcvRate,
    approveFinanceRateConflict,
  } = useBackofficeData()

  const financeRateConflicts = useMemo(
    () => offlineConflicts.filter((c) => c.status === 'PENDING_FINANCE'),
    [offlineConflicts],
  )

  const [searchParams, setSearchParams] = useSearchParams()
  const invoiceFilterParam = searchParams.get('invoice')?.trim() ?? ''

  const [activeTab, setActiveTab] = useState<CashierTab>('CONCILIACION')
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('ALL')
  const [prevInvoiceParam, setPrevInvoiceParam] = useState(invoiceFilterParam)
  const [paymentSearch, setPaymentSearch] = useState(() => invoiceFilterParam)
  const [pageSize, setPageSize] = useState<CashierPageSize>(10)
  const [currentPage, setCurrentPage] = useState(1)

  if (invoiceFilterParam !== prevInvoiceParam) {
    setPrevInvoiceParam(invoiceFilterParam)
    setPaymentSearch(invoiceFilterParam)
    setCurrentPage(1)
  }
  const [receiptPayment, setReceiptPayment] = useState<ReportedPayment | null>(
    null,
  )
  const [observeTargetId, setObserveTargetId] = useState<string | null>(null)
  const [observeReason, setObserveReason] = useState<string>(
    OBSERVATION_REASONS[0],
  )
  const [actionNotice, setActionNotice] = useState<{
    text: string
    variant: 'success' | 'warning'
  } | null>(null)
  const [error, setError] = useState<AppError | null>(null)

  // Estado de Arqueo y Cierre de Caja
  const [countedCashUsd, setCountedCashUsd] = useState('1240.00')
  const [closingNotes, setClosingNotes] = useState('')
  const [shiftClosing, setShiftClosing] = useState<ShiftClosingReceipt | null>(
    null,
  )

  // Estado de Tasa BCV
  const [manualBcvRate, setManualBcvRate] = useState(bcvRate.rate)

  const filteredPayments = useMemo(() => {
    const qText = paymentSearch.trim().toLowerCase()
    return payments.filter((p) => {
      if (paymentFilter !== 'ALL' && p.status !== paymentFilter) {
        return false
      }
      if (qText) {
        const matchesSearch =
          (p.invoiceNumber?.toLowerCase().includes(qText) ?? false) ||
          p.orderNumber.toLowerCase().includes(qText) ||
          p.customerName.toLowerCase().includes(qText) ||
          p.reference.toLowerCase().includes(qText)
        if (!matchesSearch) {
          return false
        }
      }
      return true
    })
  }, [payments, paymentFilter, paymentSearch])

  const totalPaymentsCount = filteredPayments.length
  const totalPaymentPages = Math.max(1, Math.ceil(totalPaymentsCount / pageSize))
  const safePaymentPage = Math.min(currentPage, totalPaymentPages)
  const paymentStartIndex = (safePaymentPage - 1) * pageSize
  const paginatedPayments = useMemo(
    () =>
      filteredPayments.slice(paymentStartIndex, paymentStartIndex + pageSize),
    [filteredPayments, paymentStartIndex, pageSize],
  )
  const showingPaymentsFrom =
    totalPaymentsCount === 0 ? 0 : paymentStartIndex + 1
  const showingPaymentsTo = Math.min(
    paymentStartIndex + pageSize,
    totalPaymentsCount,
  )

  const rateNumber = Math.max(0.01, Number(bcvRate.rate) || 1)
  const totalBsFromInstruments = 18450 + 84320 + 52190
  const totalUsdFromInstruments = EXPECTED_CASH_USD + 980
  const consolidatedUsd = (
    totalUsdFromInstruments +
    totalBsFromInstruments / rateNumber
  ).toFixed(2)
  const consolidatedVes = convertUsdToVes(consolidatedUsd, bcvRate.rate)

  const cashDifference = Number(countedCashUsd || 0) - EXPECTED_CASH_USD
  const isCashBalanced = Math.abs(cashDifference) < 0.005

  const handleApprovePayment = (payment: ReportedPayment) => {
    if (payment.isDuplicateReference) {
      return
    }

    const idempotencyKey = generateUuidV7()
    setError(null)
    approvePayment(payment.id, idempotencyKey)
    setActionNotice({
      text: `Pago ${payment.reference} (${payment.orderNumber}) conciliado y aprobado para despacho · Ref.: ${idempotencyKey.slice(0, 8)}`,
      variant: 'success',
    })
  }

  const handleConfirmObserve = () => {
    if (!observeTargetId) {
      return
    }
    observePayment(observeTargetId, observeReason)
    setObserveTargetId(null)
    setActionNotice({
      text: `Pago marcado como observado: "${observeReason}".`,
      variant: 'warning',
    })
  }

  const handleCloseShift = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (shiftClosing) {
      return
    }
    const { closingNumber, closedAt } = createShiftClosingStamp()
    setShiftClosing({
      closingNumber,
      closedAt,
      responsible: user?.email ?? 'cajero@karsys.com',
      consolidatedUsd,
      consolidatedVes,
      countedCashUsd: Number(countedCashUsd || 0).toFixed(2),
      differenceFormatted: formatSignedUsdDifference(cashDifference),
      isBalanced: isCashBalanced,
      notes: closingNotes.trim() || 'Sin observaciones adicionales',
    })
    setActionNotice({
      text: `Cierre de Caja ${closingNumber} emitido correctamente.`,
      variant: 'success',
    })
  }

  const handleUpdateManualBcv = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const numeric = Number(manualBcvRate)
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError({
        code: 'VAL-001',
        title: 'Tasa BCV inválida',
        message: 'Ingresa un valor numérico positivo para la tasa BCV.',
        severity: 'warning',
      })
      return
    }
    const formatted = numeric.toFixed(4)
    setError(null)
    updateManualBcvRate(formatted)
    setActionNotice({
      text: `Tasa BCV actualizada globalmente a Bs. ${formatBcvRate(formatted)}.`,
      variant: 'success',
    })
  }

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Caja, Conciliación de Pagos y Tasa BCV
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Verificación de abonos reportados, arqueo por instrumento y gestión
            de tasa oficial.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Secciones de Caja"
          className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1"
        >
          {(
            [
              { id: 'CONCILIACION', label: 'Conciliación de Pagos' },
              { id: 'ARQUEO', label: 'Arqueo y Cierre de Caja' },
              { id: 'BCV', label: 'Tasa BCV' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id)
                  setError(null)
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#7A1622] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {error && (
        <HomologatedErrorAlert
          error={error}
          onDismiss={() => setError(null)}
        />
      )}

      {financeRateConflicts.length > 0 && (
        <section className="space-y-3 rounded-xl border border-amber-300 bg-amber-50/70 p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                Aprobaciones de Diferencial de Tasa BCV (Contingencia Offline ·{' '}
                {financeRateConflicts.length})
              </h2>
            </div>
          </div>

          <div className="space-y-2">
            {financeRateConflicts.map((conflict) => (
              <div
                key={conflict.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3.5 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900">
                    {conflict.transaction.customerName} ·{' '}
                    <span className="font-mono text-[#7A1622]">
                      {formatUsd(conflict.transaction.totalUsd)}
                    </span>
                  </p>
                  <p className="font-mono text-[11px] text-slate-500">
                    ID: {conflict.id}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Tasa en cola:{' '}
                    <strong>Bs. {conflict.cachedBcvRate}</strong> → Tasa
                    vigente:{' '}
                    <strong className="text-[#0D9488]">
                      Bs. {conflict.currentBcvRate}
                    </strong>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    approveFinanceRateConflict(conflict.id)
                    setActionNotice({
                      text: `Diferencial de tasa BCV aprobado para ${conflict.transaction.customerName}. Operación lista para facturación.`,
                      variant: 'success',
                    })
                  }}
                  className="rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B7D72]"
                >
                  Aprobar Diferencial y Emitir
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {actionNotice && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${
            actionNotice.variant === 'warning'
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {actionNotice.variant === 'warning' ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            )}
            {actionNotice.text}
          </span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            aria-label="Cerrar aviso"
            className="rounded p-0.5 hover:bg-white/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tab 1: Conciliación de Pagos */}
      {activeTab === 'CONCILIACION' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <div className="relative min-w-[260px] flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={paymentSearch}
                onChange={(e) => {
                  setPaymentSearch(e.target.value)
                  if (invoiceFilterParam) {
                    setSearchParams({})
                  }
                  setCurrentPage(1)
                }}
                placeholder="Buscar por N° factura, orden, cliente o referencia..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/15"
              />
              {paymentSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setPaymentSearch('')
                    if (invoiceFilterParam) {
                      setSearchParams({})
                    }
                    setCurrentPage(1)
                  }}
                  aria-label="Limpiar búsqueda de pagos"
                  className="absolute right-2 top-2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_FILTERS.map((filter) => {
                const active = paymentFilter === filter.value
                return (
                  <button
                    key={filter.value}
                    type="button"
                    onClick={() => {
                      setPaymentFilter(filter.value)
                      setCurrentPage(1)
                    }}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#7A1622] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {filter.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="max-h-[55vh] space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-3 pr-1">
            {paginatedPayments.map((payment) => (
              <div
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#7A1622]">
                      {payment.orderNumber}
                    </span>
                    {payment.invoiceNumber && (
                      <Link
                        to={`/admin/finanzas/facturacion?invoice=${encodeURIComponent(payment.invoiceNumber)}&from=caja`}
                        className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800 transition-colors hover:border-[#7A1622] hover:text-[#7A1622]"
                      >
                        Factura {payment.invoiceNumber}
                      </Link>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        payment.status === 'VERIFIED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {payment.status === 'VERIFIED'
                        ? 'Aplicado a Factura'
                        : 'Pendiente de aplicar'}
                    </span>
                    <PaymentStatusBadge status={payment.status} />
                    {payment.isDuplicateReference && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Referencia duplicada
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-bold text-slate-900">
                    {payment.customerName}
                  </p>
                  <p className="text-xs text-slate-600">
                    {payment.method} ({payment.bank}) · Ref:{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {payment.reference}
                    </span>{' '}
                    · {payment.reportedAt}
                  </p>

                  {payment.observationReason && (
                    <p className="text-xs font-semibold text-[#7A1622]">
                      Motivo de observación: {payment.observationReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="text-right tabular-nums">
                    <p className="text-xs text-slate-500">
                      Esperado: {formatUsd(payment.expectedUsd)}
                    </p>
                    <p className="text-base font-bold text-slate-900">
                      Reportado: {formatUsd(payment.reportedUsd)}
                    </p>
                    <p className="text-xs font-semibold text-[#0D9488]">
                      {formatVes(
                        convertUsdToVes(payment.reportedUsd, bcvRate.rate),
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setReceiptPayment(payment)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Comprobante</span>
                    </button>

                    {payment.status === 'REPORTED' && (
                      <>
                        <button
                          type="button"
                          disabled={payment.isDuplicateReference}
                          onClick={() => handleApprovePayment(payment)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#61111B] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Aprobar y Conciliar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setObserveTargetId(payment.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#7A1622] bg-white px-3 py-1.5 text-xs font-semibold text-[#7A1622] hover:bg-[#7A1622]/5"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Observar</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {paginatedPayments.length === 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                No hay pagos registrados en esta categoría.
              </div>
            )}
          </div>

          {/* Paginación fija debajo del contenedor con scroll */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600 shadow-sm">
            <span>
              Mostrando{' '}
              <strong className="text-slate-900">
                {showingPaymentsFrom}–{showingPaymentsTo}
              </strong>{' '}
              de{' '}
              <strong className="text-slate-900">{totalPaymentsCount}</strong>{' '}
              pagos
            </span>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500">Mostrar:</span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  {CASHIER_PAGE_SIZES.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => {
                        setPageSize(size)
                        setCurrentPage(1)
                      }}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                        pageSize === size
                          ? 'bg-[#7A1622] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePaymentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={safePaymentPage >= totalPaymentPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPaymentPages, p + 1))
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Siguiente
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Arqueo y Cierre de Caja */}
      {activeTab === 'ARQUEO' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[#7A1622]" />
              <h2 className="text-sm font-bold text-slate-900">
                Arqueo de Caja en Tiempo Real
              </h2>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {[
                { label: 'Efectivo Divisas (USD)', amount: '$1,240.00' },
                { label: 'Efectivo Bolívares (Bs.)', amount: 'Bs. 18.450,00' },
                { label: 'Punto de Venta (Bs.)', amount: 'Bs. 84.320,00' },
                { label: 'Pago Móvil (Bs.)', amount: 'Bs. 52.190,00' },
                { label: 'Zelle / Transferencias USD', amount: '$980.00' },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between py-2.5"
                >
                  <span className="font-medium text-slate-700">
                    {row.label}
                  </span>
                  <span className="font-bold tabular-nums text-slate-900">
                    {row.amount}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Cierre de Turno / Arqueo Final
              </h2>
              {shiftClosing && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <Lock className="h-3 w-3" />
                  Turno Cerrado
                </span>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 tabular-nums">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Total Consolidado del Turno
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {formatUsd(consolidatedUsd)}
              </p>
              <p className="text-xs font-semibold text-[#0D9488]">
                {formatVes(consolidatedVes)}
              </p>
            </div>

            {shiftClosing ? (
              <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
                <p className="font-bold">
                  Comprobante de Cierre Z · {shiftClosing.closingNumber}
                </p>
                <p>Fecha y hora: {shiftClosing.closedAt}</p>
                <p>Responsable: {shiftClosing.responsible}</p>
                <p>
                  Efectivo contado:{' '}
                  <strong>{formatUsd(shiftClosing.countedCashUsd)}</strong> (
                  {shiftClosing.isBalanced
                    ? 'Cuadrado: $0.00'
                    : `Diferencia: ${shiftClosing.differenceFormatted}`}
                  )
                </p>
                <p>Observaciones: {shiftClosing.notes}</p>
              </div>
            ) : (
              <form onSubmit={handleCloseShift} className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Efectivo Físico Contado en Gaveta (USD)
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={countedCashUsd}
                    onChange={(e) => setCountedCashUsd(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>

                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 tabular-nums">
                  <span className="text-slate-600">
                    Estado de cuadre (Esperado: {formatUsd(EXPECTED_CASH_USD)}):
                  </span>
                  <span
                    className={`font-bold ${
                      isCashBalanced ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {isCashBalanced
                      ? 'Cuadrado: $0.00'
                      : `Diferencia: ${formatSignedUsdDifference(cashDifference)}`}
                  </span>
                </div>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Observaciones de cierre
                  </span>
                  <input
                    type="text"
                    value={closingNotes}
                    onChange={(e) => setClosingNotes(e.target.value)}
                    placeholder="Novedades del turno (opcional)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#7A1622] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#61111B]"
                >
                  Cerrar Caja del Turno
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      {/* Tab 3: Tasa BCV */}
      {activeTab === 'BCV' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <form
            onSubmit={handleUpdateManualBcv}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-[#0D9488]" />
              <h2 className="text-sm font-bold text-slate-900">
                Tasa BCV de Respaldo
              </h2>
            </div>

            <p className="text-xs text-slate-600">
              Tasa activa:{' '}
              <strong className="text-[#0D9488]">
                Bs. {formatBcvRate(bcvRate.rate)} / USD
              </strong>
            </p>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                Nueva tasa manual (Bs. / USD)
              </span>
              <input
                type="number"
                step="0.0001"
                value={manualBcvRate}
                onChange={(e) => setManualBcvRate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900"
              />
            </label>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B]"
            >
              Actualizar Tasa BCV
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
            <div className="border-b border-slate-200 px-5 py-3">
              <h2 className="text-sm font-bold text-slate-900">
                Historial de Tasas Aplicadas
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="px-4 py-2.5">Tasa (Bs./USD)</th>
                    <th className="px-4 py-2.5">Fecha</th>
                    <th className="px-4 py-2.5">Fuente</th>
                    <th className="px-4 py-2.5">Responsable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {bcvHistory.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3 font-bold tabular-nums text-[#0D9488]">
                        Bs. {formatBcvRate(item.rate)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {item.updatedAt}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {item.source}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {item.updatedBy}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Visor de Comprobante */}
      {receiptPayment && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-400/40 p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Visor de Comprobante · Ref. {receiptPayment.reference}
              </h3>
              <button
                type="button"
                onClick={() => setReceiptPayment(null)}
                aria-label="Cerrar visor"
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-600">
              <Eye className="mb-2 h-8 w-8 text-[#0D9488]" />
              <p className="font-semibold text-slate-900">
                {receiptPayment.receiptFileName}
              </p>
              <p className="mt-1">
                {receiptPayment.method} · {receiptPayment.bank} ·{' '}
                {formatUsd(receiptPayment.reportedUsd)}
              </p>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-[#F8F9FA] p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Pedido origen:</span>
                <span className="font-mono font-bold text-[#7A1622]">
                  {receiptPayment.orderNumber}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Factura fiscal vinculada:</span>
                <span className="font-mono font-bold text-slate-900">
                  {receiptPayment.invoiceNumber ?? 'Por emitir'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Estado de aplicación:</span>
                <span
                  className={`font-semibold ${
                    receiptPayment.status === 'VERIFIED'
                      ? 'text-emerald-700'
                      : 'text-amber-800'
                  }`}
                >
                  {receiptPayment.status === 'VERIFIED'
                    ? 'Aplicado a Factura'
                    : 'Pendiente de aplicar'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setReceiptPayment(null)}
              className="w-full rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white"
            >
              Cerrar Visor
            </button>
          </div>
        </div>
      )}

      {/* Modal Observar Pago */}
      {observeTargetId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-400/40 p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">
              Observar / Rechazar Reporte de Pago
            </h3>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                Motivo homologado
              </span>
              <select
                value={observeReason}
                onChange={(e) => setObserveReason(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              >
                {OBSERVATION_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setObserveTargetId(null)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmObserve}
                className="rounded-lg bg-[#7A1622] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Confirmar Observación
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
