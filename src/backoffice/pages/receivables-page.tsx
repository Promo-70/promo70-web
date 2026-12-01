import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  DollarSign,
  FileText,
  History,
  Lock,
  Unlock,
  X,
} from 'lucide-react'
import { Fragment, useState, type FormEvent } from 'react'
import {
  convertUsdToVes,
  formatBcvRate,
  formatUsd,
  formatVes,
} from '../../common/utils/currency'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import type {
  B2bAccount,
  B2bCreditRequest,
  CreditInvoice,
  CreditInvoiceStatus,
} from '../types/finance'

type ReceivablesTab = 'CARTERA' | 'SOLICITUDES'

type CollectionPaymentMethod =
  | 'Transferencia Bancaria (Bs.)'
  | 'Pago Móvil (Bs.)'
  | 'Zelle (USD)'
  | 'Efectivo Divisas (USD)'
  | 'Transferencia Internacional (USD)'

const PAYMENT_METHODS: ReadonlyArray<{
  value: CollectionPaymentMethod
  currency: 'VES' | 'USD'
  requiresReference: boolean
}> = [
  {
    value: 'Transferencia Bancaria (Bs.)',
    currency: 'VES',
    requiresReference: true,
  },
  { value: 'Pago Móvil (Bs.)', currency: 'VES', requiresReference: true },
  { value: 'Zelle (USD)', currency: 'USD', requiresReference: true },
  {
    value: 'Efectivo Divisas (USD)',
    currency: 'USD',
    requiresReference: false,
  },
  {
    value: 'Transferencia Internacional (USD)',
    currency: 'USD',
    requiresReference: true,
  },
]

const DEST_ACCOUNTS_VES = [
  'Banesco Bs.',
  'Mercantil Bs.',
  'Provincial Bs.',
] as const
const DEST_ACCOUNTS_USD = [
  'Zelle Corporativo',
  'Caja Principal USD',
  'Banesco Panamá USD',
] as const

const INVOICE_STATUS_STYLES: Record<CreditInvoiceStatus, string> = {
  Pendiente: 'bg-slate-100 text-slate-700 border-slate-200',
  'Abonada Parcial': 'bg-[#0D9488]/10 text-[#0D9488] border-[#0D9488]/25',
  Vencida: 'bg-red-50 text-red-700 border-red-200',
  Saldada: 'bg-emerald-50 text-emerald-700 border-emerald-200',
}

function getAgingLabel(days: number): string {
  if (days <= 0) {
    return 'Corriente'
  }
  if (days <= 15) {
    return `1–15 días (${days}d)`
  }
  if (days <= 30) {
    return `16–30 días (${days}d)`
  }
  return `+30 días (${days}d)`
}

/**
 * Pantalla BO-07: Cuentas por Cobrar y Crédito (/admin/finanzas/cxc).
 */
export function ReceivablesPage() {
  const { bcvRate } = useBackofficeAuth()
  const {
    b2bAccounts: accounts,
    b2bRequests: requests,
    registerB2bPayment,
    temporaryUnlockB2b,
    decideB2bRequest,
  } = useBackofficeData()

  const [activeTab, setActiveTab] = useState<ReceivablesTab>('CARTERA')
  const [expandedAccountIds, setExpandedAccountIds] = useState<
    Record<string, boolean>
  >(() => (accounts[0] ? { [accounts[0].id]: true } : {}))
  const [expandedInvoiceHistoryIds, setExpandedInvoiceHistoryIds] = useState<
    Record<string, boolean>
  >({})
  const [notice, setNotice] = useState<string | null>(null)

  // Modal de Abono Bimonetario vinculado a Factura
  const [paymentTarget, setPaymentTarget] = useState<B2bAccount | null>(null)
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<CollectionPaymentMethod>(
    'Transferencia Bancaria (Bs.)',
  )
  const [receivedAmount, setReceivedAmount] = useState('0.00')
  const [destinationAccount, setDestinationAccount] = useState<string>(
    DEST_ACCOUNTS_VES[0],
  )
  const [referenceNumber, setReferenceNumber] = useState('')

  const toggleExpandAccount = (accountId: string) => {
    setExpandedAccountIds((prev) => ({
      ...prev,
      [accountId]: !prev[accountId],
    }))
  }

  const toggleInvoiceHistory = (invoiceId: string) => {
    setExpandedInvoiceHistoryIds((prev) => ({
      ...prev,
      [invoiceId]: !prev[invoiceId],
    }))
  }

  const unpaidTargetInvoices =
    paymentTarget?.creditInvoices.filter(
      (inv) => Number(inv.remainingAmountUsd) > 0.005,
    ) ?? []

  const selectedInvoice =
    unpaidTargetInvoices.find((inv) => inv.id === selectedInvoiceId) ??
    unpaidTargetInvoices[0] ??
    null

  const methodConfig =
    PAYMENT_METHODS.find((m) => m.value === paymentMethod) ?? PAYMENT_METHODS[0]
  const isVesMethod = methodConfig.currency === 'VES'
  const rateNumber = Math.max(0.01, Number(bcvRate.rate) || 1)
  const numericReceived = Math.max(0, Number(receivedAmount) || 0)
  const netUsdCredit = isVesMethod
    ? Math.round((numericReceived / rateNumber) * 100) / 100
    : Math.round(numericReceived * 100) / 100
  const informativeVes = convertUsdToVes(netUsdCredit.toFixed(2), bcvRate.rate)

  const invoiceRemainingUsd = selectedInvoice
    ? Number(selectedInvoice.remainingAmountUsd)
    : 0
  const exceedsInvoiceBalance =
    selectedInvoice !== null && netUsdCredit > invoiceRemainingUsd + 0.01

  const canSubmitPayment =
    selectedInvoice !== null &&
    netUsdCredit > 0 &&
    !exceedsInvoiceBalance &&
    (!methodConfig.requiresReference || referenceNumber.trim().length > 0)

  const openPaymentModal = (
    account: B2bAccount,
    preselectedInvoice?: CreditInvoice,
  ) => {
    const unpaid = account.creditInvoices.filter(
      (inv) => Number(inv.remainingAmountUsd) > 0.005,
    )
    const targetInv = preselectedInvoice ?? unpaid[0]
    if (!targetInv) {
      return
    }
    const defaultMethod: CollectionPaymentMethod = 'Transferencia Bancaria (Bs.)'
    setPaymentTarget(account)
    setSelectedInvoiceId(targetInv.id)
    setPaymentMethod(defaultMethod)
    setReceivedAmount(
      convertUsdToVes(targetInv.remainingAmountUsd, bcvRate.rate),
    )
    setDestinationAccount(DEST_ACCOUNTS_VES[0])
    setReferenceNumber('')
  }

  const handleInvoiceChange = (nextInvoiceId: string) => {
    setSelectedInvoiceId(nextInvoiceId)
    const nextInv = unpaidTargetInvoices.find((inv) => inv.id === nextInvoiceId)
    if (!nextInv) {
      return
    }
    setReceivedAmount(
      isVesMethod
        ? convertUsdToVes(nextInv.remainingAmountUsd, bcvRate.rate)
        : nextInv.remainingAmountUsd,
    )
  }

  const handleMethodChange = (nextMethod: CollectionPaymentMethod) => {
    setPaymentMethod(nextMethod)
    const cfg =
      PAYMENT_METHODS.find((m) => m.value === nextMethod) ?? PAYMENT_METHODS[0]
    if (cfg.currency === 'VES') {
      setDestinationAccount(DEST_ACCOUNTS_VES[0])
      if (selectedInvoice) {
        setReceivedAmount(
          convertUsdToVes(selectedInvoice.remainingAmountUsd, bcvRate.rate),
        )
      }
    } else {
      setDestinationAccount(
        nextMethod === 'Efectivo Divisas (USD)'
          ? 'Caja Principal USD'
          : DEST_ACCOUNTS_USD[0],
      )
      if (selectedInvoice) {
        setReceivedAmount(selectedInvoice.remainingAmountUsd)
      }
    }
  }

  const handleRegisterPayment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!paymentTarget || !selectedInvoice || !canSubmitPayment) {
      return
    }

    registerB2bPayment(paymentTarget.id, selectedInvoice.id, {
      method: paymentMethod,
      destinationAccount,
      currency: methodConfig.currency,
      amountPaidOriginal: numericReceived.toFixed(2),
      exchangeRateBcv: bcvRate.rate,
      amountAppliedUsd: netUsdCredit,
      reference: referenceNumber.trim() || 'EFECTIVO',
    })

    const receivedFormatted = isVesMethod
      ? formatVes(numericReceived)
      : formatUsd(numericReceived)
    const refText = referenceNumber.trim()
      ? ` · Ref.: ${referenceNumber.trim()}`
      : ''

    setNotice(
      `Abono aplicado a ${selectedInvoice.invoiceNumber} (${paymentTarget.companyName}): ${receivedFormatted} (Neto: ${formatUsd(netUsdCredit)}) · ${paymentMethod} (${destinationAccount})${refText} · Op.: ${generateUuidV7().slice(0, 8)}`,
    )
    setPaymentTarget(null)
  }

  const handleTemporaryUnlock = (account: B2bAccount) => {
    temporaryUnlockB2b(account.id)
    setNotice(
      `Desbloqueo temporal por 24h autorizado para ${account.companyName}.`,
    )
  }

  const handleRequestDecision = (
    req: B2bCreditRequest,
    decision: 'APROBADO' | 'RECHAZADO',
  ) => {
    decideB2bRequest(req.id, decision)
    setNotice(
      `Solicitud de crédito de ${req.companyName} marcada como ${decision}.`,
    )
  }

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Cuentas por Cobrar y Crédito
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Gestión de cupos en USD, facturas a crédito por cliente, registro de
            abonos y control de mora.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Secciones de Cuentas por Cobrar"
          className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
        >
          {(
            [
              { id: 'CARTERA', label: 'Cartera y Cobranzas' },
              {
                id: 'SOLICITUDES',
                label: `Solicitudes de Crédito (${requests.filter((r) => r.status === 'PENDIENTE').length})`,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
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

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Cerrar aviso"
            className="rounded p-0.5 text-emerald-700 hover:bg-white/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tab 1: Cartera y Cobranzas */}
      {activeTab === 'CARTERA' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Cliente / Taller</th>
                  <th className="px-4 py-3 text-right">Límite USD</th>
                  <th className="px-4 py-3 text-right">Saldo Deudor</th>
                  <th className="px-4 py-3 text-right">Cupo Disponible</th>
                  <th className="px-4 py-3">Antigüedad</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {accounts.map((acc) => {
                  const dynamicBalance = acc.creditInvoices.reduce(
                    (sum, inv) => sum + Number(inv.remainingAmountUsd),
                    0,
                  )
                  const available = Math.max(
                    0,
                    Number(acc.creditLimitUsd) - dynamicBalance,
                  ).toFixed(2)
                  const balanceVes = convertUsdToVes(
                    dynamicBalance.toFixed(2),
                    bcvRate.rate,
                  )
                  const isExpanded = Boolean(expandedAccountIds[acc.id])
                  const hasOverdueInvoice = acc.creditInvoices.some(
                    (inv) =>
                      inv.status === 'Vencida' &&
                      Number(inv.remainingAmountUsd) > 0,
                  )
                  const hasUnpaidInvoices = acc.creditInvoices.some(
                    (inv) => Number(inv.remainingAmountUsd) > 0.005,
                  )

                  return (
                    <Fragment key={acc.id}>
                      <tr className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">
                            {acc.companyName}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {acc.rif} · Plazo {acc.termDays} días
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-800">
                          {formatUsd(acc.creditLimitUsd)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <p className="font-bold text-slate-900">
                            {formatUsd(dynamicBalance)}
                          </p>
                          <p className="text-[11px] font-semibold text-[#0D9488]">
                            {formatVes(balanceVes)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0D9488]">
                          {formatUsd(available)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-semibold ${
                              acc.overdueDays > 15 || hasOverdueInvoice
                                ? 'text-[#7A1622]'
                                : 'text-slate-700'
                            }`}
                          >
                            {getAgingLabel(acc.overdueDays)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {acc.isBlockedByMora ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                              <Lock className="h-3 w-3" />
                              Bloqueado por Mora
                            </span>
                          ) : hasOverdueInvoice || acc.overdueDays > 15 ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                              <AlertTriangle className="h-3 w-3" />
                              En Mora
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-[#0D9488]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0D9488]">
                              Activo
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleExpandAccount(acc.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                              <span>
                                Ver Facturas ({acc.creditInvoices.length})
                              </span>
                            </button>

                            {hasUnpaidInvoices && (
                              <button
                                type="button"
                                onClick={() => openPaymentModal(acc)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#7A1622] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#61111B]"
                              >
                                <DollarSign className="h-3 w-3" />
                                <span>Abonar</span>
                              </button>
                            )}

                            {acc.isBlockedByMora && (
                              <button
                                type="button"
                                onClick={() => handleTemporaryUnlock(acc)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                <Unlock className="h-3 w-3" />
                                <span>24h</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Sub-tabla desplegable de Facturas a Crédito e Historial de Abonos */}
                      {isExpanded && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={7} className="px-6 py-4">
                            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                                <FileText className="h-4 w-4 text-[#7A1622]" />
                                <h3 className="text-xs font-bold text-slate-900">
                                  Facturas a Crédito de {acc.companyName}
                                </h3>
                              </div>

                              {acc.creditInvoices.length === 0 ? (
                                <p className="py-3 text-center text-xs text-slate-500">
                                  Este cliente no registra facturas a crédito.
                                </p>
                              ) : (
                                <div className="divide-y divide-slate-200">
                                  {acc.creditInvoices.map((inv) => {
                                    const invHistoryOpen = Boolean(
                                      expandedInvoiceHistoryIds[inv.id],
                                    )
                                    const canPayInvoice =
                                      Number(inv.remainingAmountUsd) > 0.005

                                    return (
                                      <div
                                        key={inv.id}
                                        className="space-y-2 py-3 first:pt-1 last:pb-1"
                                      >
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                          <div className="space-y-0.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="font-mono font-bold text-[#7A1622]">
                                                {inv.invoiceNumber}
                                              </span>
                                              <span
                                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${INVOICE_STATUS_STYLES[inv.status]}`}
                                              >
                                                {inv.status}
                                              </span>
                                            </div>
                                            <p className="text-[11px] text-slate-500">
                                              Emisión: {inv.issueDate} ·
                                              Vencimiento: {inv.dueDate}
                                            </p>
                                          </div>

                                          <div className="flex flex-wrap items-center gap-4 tabular-nums">
                                            <div className="text-right">
                                              <p className="text-[11px] text-slate-500">
                                                Original:{' '}
                                                {formatUsd(inv.originalAmountUsd)}
                                              </p>
                                              <p className="text-[11px] font-semibold text-[#0D9488]">
                                                Abonado:{' '}
                                                {formatUsd(inv.paidAmountUsd)}
                                              </p>
                                            </div>

                                            <div className="text-right">
                                              <p className="text-[11px] text-slate-500">
                                                Pendiente
                                              </p>
                                              <p className="text-sm font-bold text-slate-900">
                                                {formatUsd(
                                                  inv.remainingAmountUsd,
                                                )}
                                              </p>
                                            </div>

                                            <div className="flex items-center gap-2">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  toggleInvoiceHistory(inv.id)
                                                }
                                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                              >
                                                <History className="h-3 w-3 text-[#0D9488]" />
                                                <span>
                                                  Abonos (
                                                  {inv.installments.length})
                                                </span>
                                              </button>

                                              {canPayInvoice && (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    openPaymentModal(acc, inv)
                                                  }
                                                  className="rounded-lg bg-[#7A1622] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#61111B]"
                                                >
                                                  Abonar
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        </div>

                                        {/* Historial de abonos de la factura */}
                                        {invHistoryOpen && (
                                          <div className="ml-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                                            {inv.installments.length === 0 ? (
                                              <p className="text-[11px] text-slate-500">
                                                Sin abonos registrados para esta
                                                factura.
                                              </p>
                                            ) : (
                                              <ul className="divide-y divide-slate-200 text-[11px]">
                                                {inv.installments.map((inst) => (
                                                  <li
                                                    key={inst.id}
                                                    className="flex flex-wrap items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0"
                                                  >
                                                    <div>
                                                      <span className="font-semibold text-slate-800">
                                                        {inst.date}
                                                      </span>{' '}
                                                      · {inst.method} (
                                                      {inst.destinationAccount})
                                                      · Ref:{' '}
                                                      <span className="font-mono font-bold text-slate-900">
                                                        {inst.reference}
                                                      </span>
                                                    </div>
                                                    <div className="tabular-nums text-right">
                                                      <span className="font-bold text-[#0D9488]">
                                                        +
                                                        {formatUsd(
                                                          inst.amountAppliedUsd,
                                                        )}{' '}
                                                        USD
                                                      </span>
                                                      {inst.currency ===
                                                        'VES' && (
                                                        <span className="ml-1.5 text-slate-500">
                                                          (
                                                          {formatVes(
                                                            inst.amountPaidOriginal,
                                                          )}{' '}
                                                          @ BCV{' '}
                                                          {formatBcvRate(
                                                            inst.exchangeRateBcv,
                                                          )}
                                                          )
                                                        </span>
                                                      )}
                                                    </div>
                                                  </li>
                                                ))}
                                              </ul>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    )
                                  })}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Solicitudes de Crédito */}
      {activeTab === 'SOLICITUDES' && (
        <div className="space-y-3">
          {requests.map((req) => (
            <div
              key={req.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900">
                  {req.companyName}
                </p>
                <p className="text-xs text-slate-600">
                  RIF: <strong className="font-mono">{req.rif}</strong> · Cupo
                  solicitado:{' '}
                  <strong className="text-[#0D9488]">
                    {formatUsd(req.requestedLimitUsd)}
                  </strong>{' '}
                  · Plazo: {req.requestedTermDays} días · {req.submittedAt}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {req.status === 'PENDIENTE' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleRequestDecision(req, 'APROBADO')}
                      className="rounded-lg bg-[#7A1622] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#61111B]"
                    >
                      Aprobar Línea de Crédito
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestDecision(req, 'RECHAZADO')}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Rechazar
                    </button>
                  </>
                ) : (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    {req.status}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Registrar Abono a Factura */}
      {paymentTarget && selectedInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="abono-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-400/40 p-4 backdrop-blur-[1px]"
        >
          <form
            onSubmit={handleRegisterPayment}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3
                  id="abono-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  Registrar Abono a Factura
                </h3>
                <p className="text-xs text-slate-500">
                  {paymentTarget.companyName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentTarget(null)}
                aria-label="Cerrar modal"
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Selector de Factura destino + Saldo pendiente de esa factura */}
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600">
                  N° de Factura destino
                </span>
                <select
                  value={selectedInvoice.id}
                  onChange={(e) => handleInvoiceChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono font-bold text-slate-900 focus:border-[#7A1622] focus:outline-none"
                >
                  {unpaidTargetInvoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} ({inv.status})
                    </option>
                  ))}
                </select>
              </label>

              <div className="text-right tabular-nums">
                <span className="font-semibold text-slate-600">
                  Saldo pendiente factura:
                </span>
                <p className="text-base font-bold text-slate-900">
                  {formatUsd(selectedInvoice.remainingAmountUsd)}
                </p>
                <p className="font-semibold text-[#0D9488]">
                  {formatVes(
                    convertUsdToVes(
                      selectedInvoice.remainingAmountUsd,
                      bcvRate.rate,
                    ),
                  )}
                </p>
              </div>
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Método / Instrumento de Pago
                </span>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    handleMethodChange(
                      e.target.value as CollectionPaymentMethod,
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-[#7A1622] focus:outline-none"
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method.value} value={method.value}>
                      {method.value}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Cuenta / Caja Destino
                </span>
                <select
                  value={destinationAccount}
                  onChange={(e) => setDestinationAccount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-[#7A1622] focus:outline-none"
                >
                  {(isVesMethod ? DEST_ACCOUNTS_VES : DEST_ACCOUNTS_USD).map(
                    (acct) => (
                      <option key={acct} value={acct}>
                        {acct}
                      </option>
                    ),
                  )}
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                {isVesMethod
                  ? 'Monto recibido en Bolívares (Bs.)'
                  : 'Monto recibido en Dólares (USD)'}
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={receivedAmount}
                onChange={(e) => setReceivedAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-[#7A1622] focus:outline-none"
              />
              <p className="pt-1 font-medium text-[#0D9488] tabular-nums">
                {isVesMethod
                  ? `Abono neto aplicado a factura: ${formatUsd(netUsdCredit)} USD (Tasa BCV: Bs. ${formatBcvRate(bcvRate.rate)})`
                  : `Equivalente informativo: ${formatVes(informativeVes)} (Tasa BCV: Bs. ${formatBcvRate(bcvRate.rate)})`}
              </p>
              {exceedsInvoiceBalance && (
                <p className="font-semibold text-red-700">
                  El abono neto ({formatUsd(netUsdCredit)}) supera el saldo
                  pendiente de la factura ({formatUsd(invoiceRemainingUsd)}).
                </p>
              )}
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                Número de Referencia / Comprobante{' '}
                {methodConfig.requiresReference ? '*' : '(opcional)'}
              </span>
              <input
                type="text"
                required={methodConfig.requiresReference}
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder={
                  methodConfig.requiresReference
                    ? 'Ej. 00491822'
                    : 'Nro. de recibo interno (opcional)'
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none"
              />
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setPaymentTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!canSubmitPayment}
                className="rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Confirmar Abono
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
