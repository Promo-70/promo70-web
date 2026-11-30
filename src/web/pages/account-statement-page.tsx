import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Smartphone,
  Upload,
  X,
} from 'lucide-react'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { CurrencyAmount } from '../../shared/components/currency-amount'
import { CURRENT_BCV_RATE } from '../../shared/data/mock-business'
import type {
  CreditOrderAccount,
  PaymentMethod,
} from '../../shared/types/client-portal'
import {
  generateIdempotencyKey,
  validateReceiptFile,
} from '../../shared/utils/file-validators'
import {
  formatDateVe,
  formatUsd,
  parseDecimal,
} from '../../shared/utils/formatters'
import { ClientPortalShell } from '../components/client-portal-shell'
import { useClientSession } from '../context/use-client-session'

interface CreditPaymentErrors {
  amountUsd?: string
  reference?: string
  receiptFile?: string
}

const CREDIT_PAYMENT_METHODS: ReadonlyArray<{
  value: PaymentMethod
  label: string
  subtitle: string
  icon: typeof Building2
}> = [
  {
    value: 'TRANSFERENCIA',
    label: 'Transferencia',
    subtitle: 'Bancaria',
    icon: Building2,
  },
  {
    value: 'PAGO_MOVIL',
    label: 'Pago móvil',
    subtitle: 'Bolívares (VES)',
    icon: Smartphone,
  },
  {
    value: 'DIVISA_ELECTRONICA',
    label: 'Divisa',
    subtitle: 'Dólares (USD)',
    icon: DollarSign,
  },
]

/**
 * Vista «Estado de cuenta»: saldo a crédito, vencimientos y reporte de pago
 * sin reducción automática de saldo hasta verificación administrativa (UI-WEB-007, RN-07).
 */
export function AccountStatementPage() {
  const { creditOrders, reportCreditPayment } = useClientSession()

  const [selectedOrder, setSelectedOrder] =
    useState<CreditOrderAccount | null>(null)
  const [amountUsd, setAmountUsd] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('TRANSFERENCIA')
  const [reference, setReference] = useState('')
  const [description, setDescription] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<CreditPaymentErrors>({})
  const [feedback, setFeedback] = useState<string | null>(null)

  const idempotencyKeyRef = useRef<string | null>(null)

  const totalPendingUsd = creditOrders
    .reduce((sum, ord) => sum + parseDecimal(ord.pendingBalanceUsd), 0)
    .toFixed(2)

  const overdueUsd = creditOrders
    .filter((ord) => ord.isOverdue)
    .reduce((sum, ord) => sum + parseDecimal(ord.pendingBalanceUsd), 0)
    .toFixed(2)

  const handleOpenReport = (order: CreditOrderAccount) => {
    setSelectedOrder(order)
    setAmountUsd('')
    setReference('')
    setDescription('')
    setReceiptFile(null)
    setErrors({})
    setFeedback(null)
    idempotencyKeyRef.current = generateIdempotencyKey()
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    const check = validateReceiptFile(file)
    if (!check.ok) {
      setReceiptFile(null)
      setErrors((prev) => ({ ...prev, receiptFile: check.message }))
      return
    }
    setReceiptFile(file)
    setErrors((prev) => ({ ...prev, receiptFile: undefined }))
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedOrder) return

    const nextErrors: CreditPaymentErrors = {}
    const numericAmount = parseDecimal(amountUsd)
    if (!amountUsd.trim() || numericAmount <= 0) {
      nextErrors.amountUsd = 'VAL-001: Ingresa un monto válido mayor a cero.'
    }
    if (!reference.trim()) {
      nextErrors.reference =
        'GC-002: Ingresa el número de referencia bancaria.'
    }
    const fileCheck = validateReceiptFile(receiptFile)
    if (!fileCheck.ok) {
      nextErrors.receiptFile = fileCheck.message
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setErrors({})
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = generateIdempotencyKey()
    }

    const result = reportCreditPayment({
      idempotencyKey: idempotencyKeyRef.current,
      creditOrderId: selectedOrder.publicId,
      amountUsd: numericAmount.toFixed(2),
      method,
      reference,
      description,
      receiptFileName: receiptFile?.name ?? 'comprobante.png',
    })

    if (result.ok) {
      setFeedback(result.message)
      setSelectedOrder(null)
      idempotencyKeyRef.current = null
    }
  }

  return (
    <ClientPortalShell
      eyebrow="Crédito y cobranzas"
      title="Estado de cuenta"
      subtitle="Consulta tu saldo total pendiente, fechas de vencimiento y reporta tus abonos con comprobante para verificación."
    >
      <div className="space-y-6">
        {/* Resumen de saldos en 3 tarjetas modernas */}
        <section
          aria-label="Resumen de estado de cuenta"
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div className="rounded-3xl border border-brand-silver/30 bg-brand-white p-6 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-silver">
              Saldo total pendiente
            </p>
            <div className="mt-2.5">
              <CurrencyAmount
                priceUsd={totalPendingUsd}
                exchangeRate={CURRENT_BCV_RATE}
                size="lg"
              />
            </div>
          </div>

          <div className="rounded-3xl border border-brand-primary/35 bg-brand-primary/5 p-6 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-primary">
              Monto vencido
            </p>
            <div className="mt-2.5">
              <CurrencyAmount
                priceUsd={overdueUsd}
                exchangeRate={CURRENT_BCV_RATE}
                size="lg"
              />
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-brand-silver/30 bg-brand-white p-6 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-silver">
              Órdenes a crédito abiertas
            </p>
            <p className="mt-2 text-3xl font-bold text-brand-black">
              {creditOrders.length}
            </p>
            <p className="mt-1 text-xs font-semibold text-brand-secondary">
              Referencia a tasa oficial BCV vigente
            </p>
          </div>
        </section>

        {feedback ? (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-2xl border border-brand-secondary/35 bg-brand-secondary/10 p-4 text-xs font-semibold text-brand-secondary"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{feedback}</span>
            </div>
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={() => setFeedback(null)}
              className="rounded-full p-0.5 opacity-75 hover:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Formulario moderno de reporte de pago */}
        {selectedOrder ? (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-5 rounded-3xl border border-brand-secondary/40 bg-brand-white p-6 shadow-xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-silver/20 pb-3.5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-secondary">
                  Reportar abono
                </p>
                <h2 className="text-base font-bold text-brand-black">
                  {selectedOrder.orderNumber} · Saldo pendiente:{' '}
                  {formatUsd(selectedOrder.pendingBalanceUsd)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-full p-1.5 text-brand-silver transition-colors hover:bg-brand-silver/15 hover:text-brand-black"
                aria-label="Cerrar reporte de pago"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Selector visual de método */}
            <div className="space-y-2">
              <span className="block text-xs font-bold uppercase tracking-wider text-brand-black">
                Método de pago
              </span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {CREDIT_PAYMENT_METHODS.map((option) => {
                  const Icon = option.icon
                  const isSelected = method === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setMethod(option.value)}
                      className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                        isSelected
                          ? 'border-brand-secondary bg-brand-secondary/10 ring-2 ring-brand-secondary/20'
                          : 'border-brand-silver/35 bg-brand-white hover:border-brand-secondary/50'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isSelected
                            ? 'bg-brand-secondary text-brand-white'
                            : 'bg-brand-silver/15 text-brand-black/70'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-brand-black">
                          {option.label}
                        </span>
                        <span className="block text-[11px] text-brand-black/65">
                          {option.subtitle}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="credit-amount"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                >
                  Monto (USD) *
                </label>
                <input
                  id="credit-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountUsd}
                  onChange={(e) => setAmountUsd(e.target.value)}
                  placeholder="Ej. 80.00"
                  className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:bg-brand-white focus:outline-none"
                />
                {errors.amountUsd ? (
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-brand-primary"
                  >
                    {errors.amountUsd}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="credit-reference"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                >
                  Número de referencia *
                </label>
                <input
                  id="credit-reference"
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Ej. 001928374"
                  className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:bg-brand-white focus:outline-none"
                />
                {errors.reference ? (
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-brand-primary"
                  >
                    {errors.reference}
                  </p>
                ) : null}
              </div>
            </div>

            <div>
              <label
                htmlFor="credit-description"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
              >
                Descripción (opcional)
              </label>
              <input
                id="credit-description"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej. Abono parcial orden a crédito"
                className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:bg-brand-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="credit-receipt" className="block cursor-pointer">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black">
                  Comprobante (JPG o PNG, máx. 5 MB) *
                </span>
                <div
                  className={`flex items-center gap-3 rounded-2xl border-2 border-dashed p-3.5 transition-all ${
                    receiptFile
                      ? 'border-brand-secondary bg-brand-secondary/5'
                      : 'border-brand-silver/45 bg-brand-silver/5 hover:border-brand-secondary'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      receiptFile
                        ? 'bg-brand-secondary text-brand-white'
                        : 'bg-brand-white text-brand-secondary shadow-sm'
                    }`}
                  >
                    {receiptFile ? (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Upload className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-brand-black">
                    {receiptFile
                      ? `Comprobante adjunto: ${receiptFile.name}`
                      : 'Haz clic para adjuntar la captura del abono'}
                  </span>
                </div>
                <input
                  id="credit-receipt"
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              {errors.receiptFile ? (
                <p
                  role="alert"
                  className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-brand-primary"
                >
                  <AlertCircle
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  {errors.receiptFile}
                </p>
              ) : null}
            </div>

            <div className="px-1">
              <button
                type="submit"
                className="group inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
              >
                <span className="inline-flex skew-x-12 items-center gap-2">
                  Enviar reporte
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </button>
            </div>
          </form>
        ) : null}

        {/* Detalle por orden a crédito */}
        <section
          aria-label="Detalle de órdenes a crédito"
          className="space-y-4"
        >
          {creditOrders.map((order) => (
            <article
              key={order.publicId}
              className="rounded-3xl border border-brand-silver/30 bg-brand-white p-5 shadow-sm transition-all hover:border-brand-primary/35 hover:shadow-md sm:p-6"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary">
                      <CreditCard className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h2 className="text-base font-bold text-brand-black">
                      {order.orderNumber}
                    </h2>
                    <span
                      className={`rounded-full px-3 py-0.5 text-[11px] font-bold ${
                        order.isOverdue
                          ? 'bg-brand-primary text-brand-white'
                          : 'bg-brand-secondary/15 text-brand-secondary'
                      }`}
                    >
                      {order.isOverdue ? 'Vencida' : 'Vigente'}
                    </span>
                  </div>
                  <p className="inline-flex items-center gap-1.5 text-xs text-brand-black/65">
                    <CalendarClock
                      className="h-3.5 w-3.5 text-brand-silver"
                      aria-hidden="true"
                    />
                    Emitida: {formatDateVe(order.issuedAt)} · Vence:{' '}
                    <strong className="text-brand-black">
                      {formatDateVe(order.dueDate)}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="text-left sm:text-right">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand-silver">
                      Saldo pendiente
                    </p>
                    <p className="text-xl font-bold text-brand-black">
                      {formatUsd(order.pendingBalanceUsd)}
                    </p>
                  </div>
                  <div className="px-1">
                    <button
                      type="button"
                      onClick={() => handleOpenReport(order)}
                      className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
                    >
                      <span className="skew-x-12">Reportar pago</span>
                    </button>
                  </div>
                </div>
              </div>

              {order.reportedPayments.length > 0 ? (
                <div className="mt-4 space-y-2 border-t border-brand-silver/20 pt-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand-secondary">
                    Pagos reportados ({order.reportedPayments.length})
                  </p>
                  {order.reportedPayments.map((payment) => (
                    <div
                      key={payment.publicId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-secondary/30 bg-brand-secondary/5 px-4 py-2.5 text-xs"
                    >
                      <span className="text-brand-black">
                        <strong>{formatUsd(payment.amountUsd)}</strong> · Ref.{' '}
                        {payment.reference}{' '}
                        <span className="text-brand-black/60">
                          ({payment.receiptFileName})
                        </span>
                      </span>
                      <span className="rounded-full bg-brand-secondary/15 px-2.5 py-0.5 text-[11px] font-bold text-brand-secondary">
                        Reportado, pendiente de verificación
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </article>
          ))}
        </section>
      </div>
    </ClientPortalShell>
  )
}
