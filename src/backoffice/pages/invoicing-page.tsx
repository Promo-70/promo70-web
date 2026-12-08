import {
  CheckCircle2,
  Eye,
  FilePlus2,
  FileText,
  Lock,
  Receipt,
  Search,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  convertUsdToVes,
  formatUsd,
  formatVes,
} from '../../common/utils/currency'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import type { FiscalInvoiceRecord } from '../types/finance'

type InvoicingTab = 'POR_FACTURAR' | 'EMITIDAS'

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const
type InvoicingPageSize = (typeof PAGE_SIZE_OPTIONS)[number]

/**
 * Pantalla BO-06: Facturación Fiscal y Notas de Crédito/Débito (/admin/finanzas/facturacion).
 */
export function InvoicingPage() {
  const { bcvRate } = useBackofficeAuth()
  const {
    invoices,
    payments,
    prefilledCreditNote,
    clearPrefilledCreditNote,
    toggleInvoiceIgtf,
    emitInvoice,
    emitFiscalNote,
  } = useBackofficeData()
  const [searchParams, setSearchParams] = useSearchParams()
  const invoiceParam = searchParams.get('invoice')?.trim() ?? ''
  const orderParam = searchParams.get('order')?.trim() ?? ''
  const actionParam = searchParams.get('action')?.trim() ?? ''
  const fromParam = searchParams.get('from')?.trim() ?? ''

  const matchedOrderInvoice = useMemo(
    () =>
      orderParam
        ? (invoices.find(
            (inv) =>
              inv.status === 'EMITIDA' &&
              inv.orderNumber.toLowerCase() === orderParam.toLowerCase(),
          ) ?? null)
        : null,
    [invoices, orderParam],
  )

  const [activeTab, setActiveTab] = useState<InvoicingTab>(() =>
    prefilledCreditNote || invoiceParam || orderParam
      ? 'EMITIDAS'
      : 'POR_FACTURAR',
  )
  const [notice, setNotice] = useState<string | null>(null)

  // Buscador y paginación en Facturas Emitidas
  const [issuedSearch, setIssuedSearch] = useState(
    () => invoiceParam || orderParam,
  )
  const [pageSize, setPageSize] = useState<InvoicingPageSize>(50)
  const [currentPage, setCurrentPage] = useState(1)

  // Modal de Detalle Fiscal
  const [detailInvoice, setDetailInvoice] =
    useState<FiscalInvoiceRecord | null>(() =>
      invoiceParam
        ? (invoices.find(
            (inv) =>
              inv.invoiceNumber.toLowerCase() === invoiceParam.toLowerCase(),
          ) ?? null)
        : null,
    )

  // Modal de Nota de Crédito / Débito
  const [noteTarget, setNoteTarget] = useState<FiscalInvoiceRecord | null>(() =>
    actionParam === 'credit_note' ? matchedOrderInvoice : null,
  )
  const [noteType, setNoteType] = useState<'NC' | 'ND'>('NC')
  const [noteAmountUsd, setNoteAmountUsd] = useState(() =>
    actionParam === 'credit_note' && matchedOrderInvoice
      ? matchedOrderInvoice.totalUsd
      : '15.00',
  )
  const [noteReason, setNoteReason] = useState(() =>
    actionParam === 'credit_note' && matchedOrderInvoice
      ? `Reembolso por quiebre de stock concurrente en mostrador (Pedido ${matchedOrderInvoice.orderNumber})`
      : '',
  )

  const orderActionKey = `${orderParam}|${actionParam}`
  const [prevOrderActionKey, setPrevOrderActionKey] = useState(orderActionKey)
  if (orderActionKey !== prevOrderActionKey) {
    setPrevOrderActionKey(orderActionKey)
    if (orderParam) {
      setActiveTab('EMITIDAS')
      setIssuedSearch(orderParam)
      setCurrentPage(1)
      if (actionParam === 'credit_note' && matchedOrderInvoice) {
        setNoteTarget(matchedOrderInvoice)
        setNoteType('NC')
        setNoteAmountUsd(matchedOrderInvoice.totalUsd)
        setNoteReason(
          `Reembolso por quiebre de stock concurrente en mostrador (Pedido ${matchedOrderInvoice.orderNumber})`,
        )
      }
    }
  }

  const pendingInvoices = invoices.filter(
    (inv) => inv.status === 'POR_FACTURAR',
  )
  const issuedInvoices = useMemo(
    () => invoices.filter((inv) => inv.status === 'EMITIDA'),
    [invoices],
  )

  const nextCorrelative = useMemo(() => {
    const maxNum = issuedInvoices.reduce((max, inv) => {
      const match = /^FAC-(\d+)$/.exec(inv.invoiceNumber)
      return match ? Math.max(max, Number(match[1])) : max
    }, 1842)
    return `FAC-${String(maxNum + 1).padStart(8, '0')}`
  }, [issuedInvoices])

  const filteredIssuedInvoices = useMemo(() => {
    const q = issuedSearch.trim().toLowerCase()
    if (!q) {
      return issuedInvoices
    }
    return issuedInvoices.filter(
      (inv) =>
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.rif.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.orderNumber.toLowerCase().includes(q),
    )
  }, [issuedInvoices, issuedSearch])

  const totalIssuedCount = filteredIssuedInvoices.length
  const totalPages = Math.max(1, Math.ceil(totalIssuedCount / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageStartIndex = (safeCurrentPage - 1) * pageSize
  const paginatedIssued = useMemo(
    () =>
      filteredIssuedInvoices.slice(pageStartIndex, pageStartIndex + pageSize),
    [filteredIssuedInvoices, pageStartIndex, pageSize],
  )
  const showingFrom = totalIssuedCount === 0 ? 0 : pageStartIndex + 1
  const showingTo = Math.min(pageStartIndex + pageSize, totalIssuedCount)

  const handleOpenPrefilledNote = () => {
    if (!prefilledCreditNote) {
      return
    }
    const target =
      issuedInvoices.find(
        (inv) => inv.invoiceNumber === prefilledCreditNote.invoiceNumber,
      ) ?? issuedInvoices[0]
    if (!target) {
      return
    }
    setActiveTab('EMITIDAS')
    setNoteTarget(target)
    setNoteType('NC')
    setNoteAmountUsd(prefilledCreditNote.amountUsd)
    setNoteReason(prefilledCreditNote.reason)
  }

  const handleEmitInvoice = (invoice: FiscalInvoiceRecord) => {
    const assignedNumber = nextCorrelative
    const idempotencyKey = generateUuidV7()
    emitInvoice(invoice.id, idempotencyKey)
    setNotice(
      `Factura ${assignedNumber} emitida de forma inmutable · Ref.: ${idempotencyKey.slice(0, 8)}`,
    )
    setActiveTab('EMITIDAS')
  }

  const handleEmitNote = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!noteTarget || !noteReason.trim()) {
      return
    }
    emitFiscalNote(noteTarget.id, noteType, noteAmountUsd, noteReason.trim())
    setNotice(
      `${noteType === 'NC' ? 'Nota de Crédito' : 'Nota de Débito'} vinculada a ${noteTarget.invoiceNumber}.`,
    )
    setNoteTarget(null)
    setNoteReason('')
  }

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Facturación Fiscal y Notas de Crédito/Débito
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Emisión de facturas fiscales y gestión de notas de crédito y débito.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {fromParam === 'caja' && (
            <Link
              to="/admin/finanzas/caja"
              className="rounded-lg border border-[#7A1622] bg-white px-3 py-1.5 text-xs font-semibold text-[#7A1622] transition-colors hover:bg-[#7A1622]/5"
            >
              ← Volver a Conciliación
            </Link>
          )}
          <div
            role="tablist"
            aria-label="Secciones de Facturación"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
          >
          {(
            [
              {
                id: 'POR_FACTURAR',
                label: `Por Facturar (${pendingInvoices.length})`,
              },
              {
                id: 'EMITIDAS',
                label: `Facturas Emitidas y Notas (${issuedInvoices.length})`,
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
      </div>

      {prefilledCreditNote && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#7A1622]/30 bg-[#7A1622]/5 px-4 py-3 text-xs text-slate-800">
          <span>
            <strong>Garantía Aprobada:</strong> Nota de Crédito lista para
            pre-cargar en{' '}
            <strong className="font-mono">
              {prefilledCreditNote.invoiceNumber}
            </strong>{' '}
            ({formatUsd(prefilledCreditNote.amountUsd)}).
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenPrefilledNote}
              className="rounded-lg bg-[#7A1622] px-3 py-1 font-semibold text-white hover:bg-[#61111B]"
            >
              Pre-cargar Nota de Crédito
            </button>
            <button
              type="button"
              onClick={clearPrefilledCreditNote}
              aria-label="Descartar pre-carga"
              className="rounded p-1 text-slate-500 hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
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

      {/* Tab 1: Por Facturar */}
      {activeTab === 'POR_FACTURAR' && (
        <div className="space-y-4">
          {pendingInvoices.map((inv) => {
            const totalVes = convertUsdToVes(inv.totalUsd, bcvRate.rate)
            return (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Receipt className="h-4 w-4 text-[#7A1622]" />
                    <span className="font-mono text-xs font-bold text-[#7A1622]">
                      Orden {inv.orderNumber}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                      Próximo correlativo: {nextCorrelative}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {inv.customerName}
                  </p>
                  <p className="text-xs text-slate-600">
                    RIF: <strong className="font-mono">{inv.rif}</strong> ·
                    Base: {formatUsd(inv.subtotalUsd)} · IVA (16%):{' '}
                    {formatUsd(inv.ivaUsd)} · IGTF (3%):{' '}
                    {formatUsd(inv.igtfUsd)}
                  </p>
                  <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={inv.appliesIgtf}
                      onChange={() => toggleInvoiceIgtf(inv.id)}
                      className="rounded border-slate-300 text-[#7A1622]"
                    />
                    <span>Aplica IGTF 3% (Pago en divisas / efectivo)</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="text-right tabular-nums">
                    <p className="text-lg font-bold text-slate-900">
                      {formatUsd(inv.totalUsd)}
                    </p>
                    <p className="text-xs font-semibold text-[#0D9488]">
                      {formatVes(totalVes)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleEmitInvoice(inv)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#61111B]"
                  >
                    <FileText className="h-4 w-4" />
                    <span>Emitir Factura Fiscal</span>
                  </button>
                </div>
              </div>
            )
          })}

          {pendingInvoices.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              No hay pedidos conciliados pendientes por facturar.
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Facturas Emitidas y Notas */}
      {activeTab === 'EMITIDAS' && (
        <div className="space-y-4">
          {/* Buscador compacto */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="relative min-w-[240px] flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={issuedSearch}
                onChange={(e) => {
                  setIssuedSearch(e.target.value)
                  setCurrentPage(1)
                }}
                placeholder="Buscar por N° factura, RIF o razón social..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/15"
              />
            </div>

            {invoiceParam && (
              <button
                type="button"
                onClick={() => {
                  setSearchParams({})
                  setIssuedSearch('')
                  setCurrentPage(1)
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Mostrar todas las facturas
              </button>
            )}
          </div>

          <div className="max-h-[55vh] space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-3 pr-1">
            {paginatedIssued.map((inv) => (
              <div
                key={inv.id}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#7A1622]">
                        {inv.invoiceNumber}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0D9488]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0D9488]">
                        <Lock className="h-3 w-3" />
                        Emitida · Inmutable
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-900">
                      {inv.customerName} ({inv.rif})
                    </p>
                    <p className="text-xs text-slate-500">
                      Orden {inv.orderNumber} · Emitida: {inv.issuedAt}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-right tabular-nums">
                      <p className="text-base font-bold text-slate-900">
                        {formatUsd(inv.totalUsd)}
                      </p>
                      <p className="text-xs font-semibold text-[#0D9488]">
                        {formatVes(convertUsdToVes(inv.totalUsd, bcvRate.rate))}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDetailInvoice(inv)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Detalle</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setNoteTarget(inv)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#7A1622] bg-white px-3 py-1.5 text-xs font-semibold text-[#7A1622] hover:bg-[#7A1622]/5"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      <span>Emitir Nota C/D</span>
                    </button>
                  </div>
                </div>

                {inv.notes.length > 0 && (
                  <div className="space-y-1.5 border-t border-slate-100 pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Notas vinculadas
                    </p>
                    {inv.notes.map((note) => (
                      <div
                        key={note.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <span>
                          <strong className="font-mono text-[#7A1622]">
                            {note.number}
                          </strong>{' '}
                          (
                          {note.type === 'NC'
                            ? 'Nota de Crédito'
                            : 'Nota de Débito'}
                          ) · {note.reason}
                        </span>
                        <span className="font-bold tabular-nums text-slate-900">
                          {formatUsd(note.amountUsd)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {paginatedIssued.length === 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                No se encontraron facturas emitidas con ese criterio.
              </div>
            )}
          </div>

          {/* Paginación estándar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-sm">
            <span>
              Mostrando{' '}
              <strong className="text-slate-900">
                {showingFrom}–{showingTo}
              </strong>{' '}
              de <strong className="text-slate-900">{totalIssuedCount}</strong>
            </span>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-medium text-slate-500">
                  Mostrar:
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  {PAGE_SIZE_OPTIONS.map((size) => (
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
                  disabled={safeCurrentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={safeCurrentPage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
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

      {/* Modal Detalle de Factura Fiscal */}
      {detailInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="invoice-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-400/40 p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3
                  id="invoice-detail-title"
                  className="text-base font-bold text-slate-900"
                >
                  Documento Fiscal · {detailInvoice.invoiceNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  Orden {detailInvoice.orderNumber} · Emitida{' '}
                  {detailInvoice.issuedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailInvoice(null)}
                aria-label="Cerrar detalle"
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Razón Social:</span>
                <strong className="text-slate-900">
                  {detailInvoice.customerName}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">RIF:</span>
                <strong className="font-mono text-slate-900">
                  {detailInvoice.rif}
                </strong>
              </div>
              <div className="border-t border-slate-200 pt-2 flex justify-between tabular-nums">
                <span className="text-slate-600">Base Imponible:</span>
                <span className="font-semibold text-slate-900">
                  {formatUsd(detailInvoice.subtotalUsd)}
                </span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span className="text-slate-600">IVA (16%):</span>
                <span className="font-semibold text-slate-900">
                  {formatUsd(detailInvoice.ivaUsd)}
                </span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span className="text-slate-600">IGTF (3%):</span>
                <span className="font-semibold text-slate-900">
                  {formatUsd(detailInvoice.igtfUsd)}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-slate-200 pt-2 tabular-nums">
                <span className="font-bold text-slate-900">Total Dual:</span>
                <div className="text-right">
                  <p className="text-base font-bold text-slate-900">
                    {formatUsd(detailInvoice.totalUsd)}
                  </p>
                  <p className="font-semibold text-[#0D9488]">
                    {formatVes(
                      convertUsdToVes(detailInvoice.totalUsd, bcvRate.rate),
                    )}
                  </p>
                </div>
              </div>
            </div>

            {detailInvoice.notes.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <p className="font-semibold text-slate-700">
                  Notas asociadas ({detailInvoice.notes.length}):
                </p>
                {detailInvoice.notes.map((n) => (
                  <div
                    key={n.id}
                    className="flex justify-between rounded-lg border border-slate-200 px-3 py-1.5"
                  >
                    <span>
                      <strong className="font-mono text-[#7A1622]">
                        {n.number}
                      </strong>{' '}
                      · {n.reason}
                    </span>
                    <strong className="tabular-nums">
                      {formatUsd(n.amountUsd)}
                    </strong>
                  </div>
                ))}
              </div>
            )}

            {/* Pagos Reportados y Conciliados */}
            {(() => {
              const linkedPayments = payments.filter(
                (p) =>
                  p.invoiceNumber === detailInvoice.invoiceNumber ||
                  p.orderNumber === detailInvoice.orderNumber,
              )
              return (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-[#F8F9FA] p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-slate-900">
                      Pagos Reportados y Conciliados ({linkedPayments.length})
                    </p>
                    <Link
                      to={`/admin/finanzas/caja?invoice=${encodeURIComponent(detailInvoice.invoiceNumber)}`}
                      className="font-semibold text-[#0D9488] hover:underline"
                    >
                      Ver pagos en Conciliación →
                    </Link>
                  </div>
                  {linkedPayments.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      No hay abonos reportados vinculados aún a este documento.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {linkedPayments.map((lp) => (
                        <div
                          key={lp.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">
                              {lp.method} · Ref.{' '}
                              <span className="font-mono">{lp.reference}</span>
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {lp.bank} ·{' '}
                              {lp.status === 'VERIFIED'
                                ? 'Conciliado'
                                : lp.status === 'OBSERVED'
                                  ? 'Observado'
                                  : 'Por Verificar'}
                            </p>
                          </div>
                          <div className="text-right tabular-nums">
                            <p className="font-bold text-slate-900">
                              {formatUsd(lp.reportedUsd)}
                            </p>
                            <p className="text-[11px] font-semibold text-[#0D9488]">
                              {formatVes(
                                convertUsdToVes(lp.reportedUsd, bcvRate.rate),
                              )}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })()}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setDetailInvoice(null)}
                className="rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B]"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Emitir Nota de Crédito / Débito */}
      {noteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-400/40 p-4 backdrop-blur-[1px]"
        >
          <form
            onSubmit={handleEmitNote}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Emitir Nota vinculada a {noteTarget.invoiceNumber}
              </h3>
              <button
                type="button"
                onClick={() => setNoteTarget(null)}
                aria-label="Cerrar modal"
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Tipo</span>
                <select
                  value={noteType}
                  onChange={(e) => setNoteType(e.target.value as 'NC' | 'ND')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                >
                  <option value="NC">Nota de Crédito</option>
                  <option value="ND">Nota de Débito</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Monto (USD)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={noteAmountUsd}
                  onChange={(e) => setNoteAmountUsd(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                Motivo fiscal / de garantía
              </span>
              <input
                type="text"
                required
                value={noteReason}
                onChange={(e) => setNoteReason(e.target.value)}
                placeholder="Ej. Devolución de garantía aprobada o ajuste cambiario"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNoteTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#7A1622] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Emitir Nota
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
