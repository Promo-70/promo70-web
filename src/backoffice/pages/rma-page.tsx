import {
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Search,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useBackofficeData } from '../components/backoffice-data-store'
import type { QuarantineItem, RmaRequest } from '../types/inventory-system'

type WarrantyTab = 'SOLICITUDES' | 'CUARENTENA' | 'HISTORIAL'
type PageSizeOption = 10 | 20 | 50

const REASON_LABELS: Record<RmaRequest['reasonType'], string> = {
  INCOMPATIBILIDAD_SELLADA: 'Devolución (empaque sellado)',
  FALLA_FABRICA: 'Garantía por falla técnica',
  DEFECTO_FABRICA: 'Defecto de fábrica',
}

const REQUEST_STATUS_BADGE: Record<
  RmaRequest['status'],
  { label: string; className: string }
> = {
  SOLICITADO: {
    label: 'Solicitado',
    className: 'bg-[#0D9488]/15 text-[#0D9488]',
  },
  EN_EVALUACION: {
    label: 'En Evaluación',
    className: 'bg-amber-100 text-amber-800',
  },
  APROBADO_STOCK: {
    label: 'Resuelto',
    className: 'bg-emerald-100 text-emerald-800',
  },
  APROBADO_CUARENTENA: {
    label: 'Resuelto',
    className: 'bg-emerald-100 text-emerald-800',
  },
  RECHAZADO: {
    label: 'Rechazado',
    className: 'bg-red-100 text-red-700',
  },
}

const QUARANTINE_STATUS_BADGE: Record<
  QuarantineItem['status'],
  { label: string; className: string }
> = {
  EN_CUARENTENA: {
    label: 'En Cuarentena',
    className: 'bg-amber-100 text-amber-800',
  },
  RECLAMO_PROVEEDOR: {
    label: 'Reclamo a Proveedor',
    className: 'bg-[#7A1622]/10 text-[#7A1622]',
  },
  RESUELTO: {
    label: 'Resuelto',
    className: 'bg-emerald-100 text-emerald-800',
  },
}

interface PaginationFooterProps {
  startIdx: number
  endIdx: number
  totalCount: number
  currentPage: number
  totalPages: number
  pageSize: PageSizeOption
  onPageChange: (page: number) => void
  onPageSizeChange: (size: PageSizeOption) => void
}

function PaginationFooter({
  startIdx,
  endIdx,
  totalCount,
  currentPage,
  totalPages,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: PaginationFooterProps) {
  return (
    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
      <span>
        Mostrando <strong className="text-slate-900">{startIdx}–{endIdx}</strong>{' '}
        de <strong className="text-slate-900">{totalCount}</strong>
      </span>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <span className="text-[11px] font-medium text-slate-500">
            Mostrar:
          </span>
          {([10, 20, 50] as const).map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => onPageSizeChange(size)}
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                pageSize === size
                  ? 'bg-[#7A1622] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {size}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Anterior
          </button>
          <span className="font-mono text-[11px] text-slate-500">
            {currentPage}/{totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Siguiente
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Pantalla BO-11: Garantías y Devoluciones (/admin/postventa/rma).
 */
export function RmaPage() {
  const {
    invoices,
    orders,
    products,
    rmaRequests: requests,
    quarantineItems: quarantine,
    createWarrantyRequest,
    decideRma,
    advanceQuarantineStatus,
  } = useBackofficeData()

  const [activeTab, setActiveTab] = useState<WarrantyTab>('SOLICITUDES')
  const [notice, setNotice] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<PageSizeOption>(10)

  const emittedInvoices = useMemo(
    () => invoices.filter((inv) => inv.status === 'EMITIDA'),
    [invoices],
  )

  // Modal: Nueva Solicitud vinculada a Factura
  const [newModalOpen, setNewModalOpen] = useState(false)
  const [selectedInvoiceNum, setSelectedInvoiceNum] = useState(
    () => emittedInvoices[0]?.invoiceNumber ?? '',
  )
  const [selectedPartCode, setSelectedPartCode] = useState(
    () => products[0]?.sku ?? '',
  )
  const [returnQty, setReturnQty] = useState('1')
  const [reasonType, setReasonType] = useState<RmaRequest['reasonType']>(
    'INCOMPATIBILIDAD_SELLADA',
  )
  const [diagnosisNotes, setDiagnosisNotes] = useState('')
  const [newFormError, setNewFormError] = useState<string | null>(null)

  // Modal: Cierre de Dictamen (Aprobar / Dictaminar)
  const [dictamenTarget, setDictamenTarget] = useState<RmaRequest | null>(null)
  const [physicalDestination, setPhysicalDestination] = useState<
    'APROBADO_STOCK' | 'APROBADO_CUARENTENA'
  >('APROBADO_STOCK')
  const [compensationType, setCompensationType] = useState<
    'NOTA_CREDITO' | 'REEMPLAZO_FISICO'
  >('NOTA_CREDITO')

  // Modal: Rechazar Solicitud
  const [rejectTarget, setRejectTarget] = useState<RmaRequest | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [rejectError, setRejectError] = useState<string | null>(null)

  // Modal: Registrar Reclamo a Proveedor (Cuarentena)
  const [claimTarget, setClaimTarget] = useState<QuarantineItem | null>(null)
  const [claimNumber, setClaimNumber] = useState('')

  const selectedInvoice = useMemo(
    () =>
      emittedInvoices.find((inv) => inv.invoiceNumber === selectedInvoiceNum) ??
      emittedInvoices[0] ??
      null,
    [emittedInvoices, selectedInvoiceNum],
  )

  const invoicePartOptions = useMemo(() => {
    if (!selectedInvoice) {
      return products
    }
    const matchingOrder = orders.find(
      (o) => o.orderNumber === selectedInvoice.orderNumber,
    )
    if (matchingOrder && matchingOrder.items.length > 0) {
      const orderCodes = new Set(matchingOrder.items.map((i) => i.sku))
      const matched = products.filter((p) => orderCodes.has(p.sku))
      if (matched.length > 0) {
        return matched
      }
    }
    return products.slice(0, 12)
  }, [selectedInvoice, orders, products])

  const activeRequests = useMemo(
    () =>
      requests.filter(
        (r) => r.status === 'SOLICITADO' || r.status === 'EN_EVALUACION',
      ),
    [requests],
  )

  const activeQuarantine = useMemo(
    () => quarantine.filter((q) => q.status !== 'RESUELTO'),
    [quarantine],
  )

  const resolvedRequests = useMemo(
    () =>
      requests.filter(
        (r) =>
          r.status === 'APROBADO_STOCK' ||
          r.status === 'APROBADO_CUARENTENA' ||
          r.status === 'RECHAZADO',
      ),
    [requests],
  )

  const resolvedQuarantine = useMemo(
    () => quarantine.filter((q) => q.status === 'RESUELTO'),
    [quarantine],
  )

  const paginatedActiveRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const filtered = activeRequests.filter(
      (req) =>
        !q ||
        `${req.rmaNumber} ${req.invoiceNumber} ${req.customerName} ${req.sku} ${req.productName}`
          .toLowerCase()
          .includes(q),
    )
    const totalCount = filtered.length
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
    const currentPage = Math.min(page, totalPages)
    const start = (currentPage - 1) * pageSize
    return {
      rows: filtered.slice(start, start + pageSize),
      totalCount,
      totalPages,
      currentPage,
      startIdx: totalCount === 0 ? 0 : start + 1,
      endIdx: Math.min(start + pageSize, totalCount),
    }
  }, [activeRequests, searchQuery, page, pageSize])

  const paginatedQuarantine = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const filtered = activeQuarantine.filter(
      (item) =>
        !q ||
        `${item.rmaNumber} ${item.sku} ${item.productName} ${item.supplierName} ${item.supplierClaimNumber ?? ''}`
          .toLowerCase()
          .includes(q),
    )
    const totalCount = filtered.length
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
    const currentPage = Math.min(page, totalPages)
    const start = (currentPage - 1) * pageSize
    return {
      rows: filtered.slice(start, start + pageSize),
      totalCount,
      totalPages,
      currentPage,
      startIdx: totalCount === 0 ? 0 : start + 1,
      endIdx: Math.min(start + pageSize, totalCount),
    }
  }, [activeQuarantine, searchQuery, page, pageSize])

  const combinedResolvedItems = useMemo(() => {
    const fromRequests = resolvedRequests.map((req) => ({
      id: req.id,
      code: req.rmaNumber,
      reference: `Factura ${req.invoiceNumber}`,
      party: req.customerName,
      part: `${req.sku} — ${req.productName}`,
      statusLabel: REQUEST_STATUS_BADGE[req.status].label,
      statusClass: REQUEST_STATUS_BADGE[req.status].className,
      resolutionDetail:
        req.status === 'RECHAZADO'
          ? req.rejectionReason ?? 'Rechazado por dictamen técnico'
          : req.compensationType === 'REEMPLAZO_FISICO'
            ? 'Cambio físico entregado'
            : `Nota de Crédito ${req.creditNoteNumber ?? 'emitida'}`,
      resolvedAt: req.resolvedAt ?? req.submittedAt,
    }))
    const fromQuarantine = resolvedQuarantine.map((item) => ({
      id: item.id,
      code: item.rmaNumber,
      reference: item.supplierClaimNumber
        ? `Reclamo ${item.supplierClaimNumber}`
        : 'Cuarentena',
      party: item.supplierName,
      part: `${item.sku} — ${item.productName}`,
      statusLabel: 'Resuelto',
      statusClass: 'bg-emerald-100 text-emerald-800',
      resolutionDetail: item.defectNotes,
      resolvedAt: item.resolvedAt ?? 'Reciente',
    }))
    return [...fromRequests, ...fromQuarantine]
  }, [resolvedRequests, resolvedQuarantine])

  const paginatedHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const filtered = combinedResolvedItems.filter(
      (row) =>
        !q ||
        `${row.code} ${row.reference} ${row.party} ${row.part} ${row.resolutionDetail}`
          .toLowerCase()
          .includes(q),
    )
    const totalCount = filtered.length
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
    const currentPage = Math.min(page, totalPages)
    const start = (currentPage - 1) * pageSize
    return {
      rows: filtered.slice(start, start + pageSize),
      totalCount,
      totalPages,
      currentPage,
      startIdx: totalCount === 0 ? 0 : start + 1,
      endIdx: Math.min(start + pageSize, totalCount),
    }
  }, [combinedResolvedItems, searchQuery, page, pageSize])

  const openNewRequestModal = () => {
    const defaultInv = emittedInvoices[0]?.invoiceNumber ?? ''
    setSelectedInvoiceNum(defaultInv)
    setSelectedPartCode(products[0]?.sku ?? '')
    setReturnQty('1')
    setReasonType('INCOMPATIBILIDAD_SELLADA')
    setDiagnosisNotes('')
    setNewFormError(null)
    setNewModalOpen(true)
  }

  const handleInvoiceSelectionChange = (invNum: string) => {
    setSelectedInvoiceNum(invNum)
    const inv = emittedInvoices.find((i) => i.invoiceNumber === invNum)
    if (inv) {
      const ord = orders.find((o) => o.orderNumber === inv.orderNumber)
      if (ord && ord.items[0]) {
        setSelectedPartCode(ord.items[0].sku)
      }
    }
  }

  const handleCreateRequestSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedInvoice || !selectedPartCode || !diagnosisNotes.trim()) {
      setNewFormError(
        'Selecciona la factura, el repuesto e ingresa el diagnóstico o observación del cliente.',
      )
      return
    }
    const product = products.find((p) => p.sku === selectedPartCode)
    const created = createWarrantyRequest({
      invoiceNumber: selectedInvoice.invoiceNumber,
      customerName: selectedInvoice.customerName,
      sku: selectedPartCode,
      productName: product?.name ?? selectedPartCode,
      quantity: Math.max(1, Number(returnQty) || 1),
      reasonType,
      diagnosisNotes: diagnosisNotes.trim(),
    })
    setNewModalOpen(false)
    setActiveTab('SOLICITUDES')
    setPage(1)
    setNotice(
      `Solicitud ${created.rmaNumber} creada para factura ${created.invoiceNumber} (${created.customerName}).`,
    )
  }

  const openDictamenModal = (req: RmaRequest) => {
    setDictamenTarget(req)
    setPhysicalDestination(
      req.reasonType === 'INCOMPATIBILIDAD_SELLADA'
        ? 'APROBADO_STOCK'
        : 'APROBADO_CUARENTENA',
    )
    setCompensationType('NOTA_CREDITO')
  }

  const handleConfirmDictamen = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!dictamenTarget) {
      return
    }
    const generatedNc = decideRma(dictamenTarget.id, physicalDestination, {
      compensationType,
    })

    const destText =
      physicalDestination === 'APROBADO_STOCK'
        ? 'reingresado a Stock Vendible'
        : 'enviado a Cuarentena para reclamo a proveedor'
    const compText =
      compensationType === 'NOTA_CREDITO'
        ? `Nota de Crédito ${generatedNc ?? ''} pre-cargada en Facturación`
        : 'Cambio físico (repuesto de reemplazo) autorizado'

    setNotice(`${dictamenTarget.rmaNumber} aprobado: ${destText}. ${compText}.`)
    setDictamenTarget(null)
  }

  const openRejectModal = (req: RmaRequest) => {
    setRejectTarget(req)
    setRejectionReason('')
    setRejectError(null)
  }

  const handleConfirmReject = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!rejectTarget) {
      return
    }
    if (!rejectionReason.trim()) {
      setRejectError('Ingresa el motivo técnico del rechazo.')
      return
    }
    decideRma(rejectTarget.id, 'RECHAZADO', {
      rejectionReason: rejectionReason.trim(),
    })
    setNotice(`${rejectTarget.rmaNumber} rechazado por evaluación técnica.`)
    setRejectTarget(null)
  }

  const handleEscalateOrResolveQuarantine = (item: QuarantineItem) => {
    if (item.status === 'EN_CUARENTENA') {
      setClaimTarget(item)
      setClaimNumber('')
      return
    }
    advanceQuarantineStatus(item.id)
    setNotice(
      `${item.rmaNumber} marcado como Resuelto y trasladado al Historial Resuelto.`,
    )
  }

  const handleConfirmSupplierClaim = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!claimTarget) {
      return
    }
    advanceQuarantineStatus(claimTarget.id, claimNumber.trim())
    setNotice(
      `Reclamo a proveedor registrado para ${claimTarget.rmaNumber}.`,
    )
    setClaimTarget(null)
  }

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Garantías y Devoluciones
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Dictamen técnico vinculado a factura, control de cuarentena por
            defecto y emisión de notas de crédito o reemplazos.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewRequestModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B]"
        >
          <Plus className="h-4 w-4" />
          <span>+ Nueva Solicitud</span>
        </button>
      </div>

      {/* Pestañas + Buscador */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div
          role="tablist"
          aria-label="Secciones de Garantías y Devoluciones"
          className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1"
        >
          {(
            [
              {
                id: 'SOLICITUDES',
                label: `Solicitudes Activas (${activeRequests.length})`,
              },
              {
                id: 'CUARENTENA',
                label: `Cuarentena y Proveedores (${activeQuarantine.length})`,
              },
              {
                id: 'HISTORIAL',
                label: `Historial Resuelto (${combinedResolvedItems.length})`,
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
                onClick={() => {
                  setActiveTab(tab.id)
                  setPage(1)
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

        <div className="relative min-w-[260px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setPage(1)
            }}
            placeholder="Buscar por código GAR, factura, cliente o repuesto..."
            className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400"
          />
        </div>
      </div>

      {notice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0D9488]/30 bg-[#0D9488]/10 px-4 py-2.5 text-xs font-medium text-slate-800">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#0D9488]" />
            {notice}
          </span>
          <div className="flex items-center gap-2">
            <Link
              to="/admin/finanzas/facturacion"
              className="rounded-lg bg-[#7A1622] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#61111B]"
            >
              Ir a Facturación
            </Link>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Cerrar aviso"
              className="rounded p-0.5 text-slate-500 hover:bg-white/60"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Pestaña 1: Solicitudes Activas */}
      {activeTab === 'SOLICITUDES' && (
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="max-h-[460px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3.5 py-2.5">Código y Factura</th>
                  <th className="px-3.5 py-2.5">Cliente y Repuesto</th>
                  <th className="px-3.5 py-2.5">Motivo y Diagnóstico</th>
                  <th className="px-3.5 py-2.5">Estado</th>
                  <th className="px-3.5 py-2.5 text-right">Dictamen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedActiveRequests.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-xs text-slate-500"
                    >
                      No hay solicitudes activas que coincidan con la búsqueda.
                    </td>
                  </tr>
                ) : (
                  paginatedActiveRequests.rows.map((req) => {
                    const badge = REQUEST_STATUS_BADGE[req.status]
                    return (
                      <tr key={req.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-3">
                          <p className="font-mono font-bold text-[#7A1622]">
                            {req.rmaNumber}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            Factura {req.invoiceNumber}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {req.submittedAt}
                          </p>
                        </td>
                        <td className="px-3.5 py-3">
                          <p className="font-semibold text-slate-900">
                            {req.customerName}
                          </p>
                          <p className="text-slate-700">
                            <span className="font-mono font-semibold">
                              {req.sku}
                            </span>{' '}
                            — {req.productName}
                            {req.quantity && req.quantity > 1
                              ? ` (x${req.quantity})`
                              : ''}
                          </p>
                        </td>
                        <td className="max-w-xs px-3.5 py-3">
                          <p className="font-semibold text-slate-800">
                            {REASON_LABELS[req.reasonType]}
                          </p>
                          {req.diagnosisNotes && (
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {req.diagnosisNotes}
                            </p>
                          )}
                        </td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openDictamenModal(req)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0D9488] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#0B7D72]"
                            >
                              <ClipboardCheck className="h-3.5 w-3.5" />
                              <span>Aprobar / Dictaminar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openRejectModal(req)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Rechazar</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <PaginationFooter
            startIdx={paginatedActiveRequests.startIdx}
            endIdx={paginatedActiveRequests.endIdx}
            totalCount={paginatedActiveRequests.totalCount}
            currentPage={paginatedActiveRequests.currentPage}
            totalPages={paginatedActiveRequests.totalPages}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        </section>
      )}

      {/* Pestaña 2: Cuarentena y Proveedores */}
      {activeTab === 'CUARENTENA' && (
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="max-h-[460px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3.5 py-2.5">Caso y Código</th>
                  <th className="px-3.5 py-2.5">Repuesto</th>
                  <th className="px-3.5 py-2.5">Proveedor y Falla</th>
                  <th className="px-3.5 py-2.5">Estado</th>
                  <th className="px-3.5 py-2.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedQuarantine.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-xs text-slate-500"
                    >
                      No hay piezas en cuarentena que coincidan con la búsqueda.
                    </td>
                  </tr>
                ) : (
                  paginatedQuarantine.rows.map((item) => {
                    const badge = QUARANTINE_STATUS_BADGE[item.status]
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-3">
                          <div className="flex items-center gap-1.5">
                            <ShieldAlert className="h-3.5 w-3.5 text-[#7A1622]" />
                            <span className="font-mono font-bold text-[#7A1622]">
                              {item.rmaNumber}
                            </span>
                          </div>
                          {item.supplierClaimNumber && (
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                              Reclamo: {item.supplierClaimNumber}
                            </p>
                          )}
                        </td>
                        <td className="px-3.5 py-3">
                          <p className="font-mono font-semibold text-slate-800">
                            {item.sku}
                          </p>
                          <p className="text-slate-700">{item.productName}</p>
                        </td>
                        <td className="px-3.5 py-3">
                          <p className="font-semibold text-slate-900">
                            {item.supplierName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {item.defectNotes}
                          </p>
                        </td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleEscalateOrResolveQuarantine(item)}
                            className="rounded-lg border border-[#7A1622] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#7A1622] transition-colors hover:bg-[#7A1622]/5"
                          >
                            {item.status === 'EN_CUARENTENA'
                              ? 'Registrar Reclamo a Proveedor'
                              : 'Marcar Resuelto'}
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <PaginationFooter
            startIdx={paginatedQuarantine.startIdx}
            endIdx={paginatedQuarantine.endIdx}
            totalCount={paginatedQuarantine.totalCount}
            currentPage={paginatedQuarantine.currentPage}
            totalPages={paginatedQuarantine.totalPages}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        </section>
      )}

      {/* Pestaña 3: Historial Resuelto */}
      {activeTab === 'HISTORIAL' && (
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="max-h-[460px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3.5 py-2.5">Código</th>
                  <th className="px-3.5 py-2.5">Cliente / Proveedor</th>
                  <th className="px-3.5 py-2.5">Repuesto</th>
                  <th className="px-3.5 py-2.5">Resolución</th>
                  <th className="px-3.5 py-2.5">Estado</th>
                  <th className="px-3.5 py-2.5">Cierre</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedHistory.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-xs text-slate-500"
                    >
                      No hay casos resueltos que coincidan con la búsqueda.
                    </td>
                  </tr>
                ) : (
                  paginatedHistory.rows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-3.5 py-3">
                        <p className="font-mono font-bold text-[#7A1622]">
                          {row.code}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {row.reference}
                        </p>
                      </td>
                      <td className="px-3.5 py-3 font-medium text-slate-900">
                        {row.party}
                      </td>
                      <td className="px-3.5 py-3 text-slate-700">{row.part}</td>
                      <td className="px-3.5 py-3 text-slate-600">
                        {row.resolutionDetail}
                      </td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${row.statusClass}`}
                        >
                          {row.statusLabel}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-slate-500">
                        {row.resolvedAt}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <PaginationFooter
            startIdx={paginatedHistory.startIdx}
            endIdx={paginatedHistory.endIdx}
            totalCount={paginatedHistory.totalCount}
            currentPage={paginatedHistory.currentPage}
            totalPages={paginatedHistory.totalPages}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        </section>
      )}

      {/* Modal 1: Nueva Solicitud vinculada a Factura */}
      {newModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-warranty-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3
                  id="new-warranty-title"
                  className="text-sm font-bold text-slate-900"
                >
                  Nueva Solicitud de Garantía o Devolución
                </h3>
                <p className="text-xs text-slate-500">
                  Vincula el caso directamente a una factura emitida.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                aria-label="Cerrar modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleCreateRequestSubmit}
              className="space-y-4 p-5 text-xs"
            >
              {newFormError && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 font-medium text-amber-900">
                  {newFormError}
                </div>
              )}

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Factura de Origen *
                </span>
                <select
                  value={selectedInvoiceNum}
                  onChange={(e) => handleInvoiceSelectionChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                >
                  {emittedInvoices.map((inv) => (
                    <option key={inv.id} value={inv.invoiceNumber}>
                      {inv.invoiceNumber} — {inv.customerName} (
                      {inv.issuedAt ?? 'Reciente'})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="font-semibold text-slate-700">
                    Repuesto a devolver *
                  </span>
                  <select
                    value={selectedPartCode}
                    onChange={(e) => setSelectedPartCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  >
                    {invoicePartOptions.map((part) => (
                      <option key={part.sku} value={part.sku}>
                        {part.sku} — {part.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Cantidad</span>
                  <input
                    type="number"
                    min="1"
                    value={returnQty}
                    onChange={(e) => setReturnQty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono font-semibold text-slate-900"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Tipo / Motivo *
                </span>
                <select
                  value={reasonType}
                  onChange={(e) =>
                    setReasonType(e.target.value as RmaRequest['reasonType'])
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                >
                  <option value="INCOMPATIBILIDAD_SELLADA">
                    Devolución (empaque sellado)
                  </option>
                  <option value="FALLA_FABRICA">
                    Garantía por falla técnica
                  </option>
                  <option value="DEFECTO_FABRICA">Defecto de fábrica</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Diagnóstico / Observación del cliente o taller *
                </span>
                <textarea
                  rows={3}
                  value={diagnosisNotes}
                  onChange={(e) => setDiagnosisNotes(e.target.value)}
                  placeholder="Describe la falla reportada o motivo de la devolución..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setNewModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#7A1622] px-4 py-2 font-semibold text-white hover:bg-[#61111B]"
                >
                  Registrar Solicitud
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Cierre de Dictamen (Destino + Compensación) */}
      {dictamenTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dictamen-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3
                  id="dictamen-title"
                  className="text-sm font-bold text-slate-900"
                >
                  Cierre de Dictamen — {dictamenTarget.rmaNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  {dictamenTarget.customerName} · {dictamenTarget.sku}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDictamenTarget(null)}
                aria-label="Cerrar dictamen"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmDictamen} className="space-y-4 p-5 text-xs">
              <div className="space-y-2">
                <p className="font-semibold text-slate-800">
                  1. Destino físico de la pieza:
                </p>
                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
                  <input
                    type="radio"
                    name="physicalDestination"
                    checked={physicalDestination === 'APROBADO_STOCK'}
                    onChange={() => setPhysicalDestination('APROBADO_STOCK')}
                    className="mt-0.5 accent-[#0D9488]"
                  />
                  <div>
                    <p className="font-semibold text-slate-900">
                      Reingreso a Stock Vendible
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Empaque intacto y pieza apta para la venta inmediata.
                    </p>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
                  <input
                    type="radio"
                    name="physicalDestination"
                    checked={physicalDestination === 'APROBADO_CUARENTENA'}
                    onChange={() =>
                      setPhysicalDestination('APROBADO_CUARENTENA')
                    }
                    className="mt-0.5 accent-[#7A1622]"
                  />
                  <div>
                    <p className="font-semibold text-slate-900">
                      Enviar a Cuarentena / Reclamo a Proveedor
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Pieza defectuosa; se separa del stock vendible para
                      gestión con proveedor.
                    </p>
                  </div>
                </label>
              </div>

              <div className="space-y-2">
                <p className="font-semibold text-slate-800">
                  2. Compensación al cliente:
                </p>
                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
                  <input
                    type="radio"
                    name="compensationType"
                    checked={compensationType === 'NOTA_CREDITO'}
                    onChange={() => setCompensationType('NOTA_CREDITO')}
                    className="mt-0.5 accent-[#7A1622]"
                  />
                  <div>
                    <p className="font-semibold text-slate-900">
                      Emitir Nota de Crédito Fiscal (NC)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Genera correlativo NC vinculado a{' '}
                      {dictamenTarget.invoiceNumber}.
                    </p>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
                  <input
                    type="radio"
                    name="compensationType"
                    checked={compensationType === 'REEMPLAZO_FISICO'}
                    onChange={() => setCompensationType('REEMPLAZO_FISICO')}
                    className="mt-0.5 accent-[#0D9488]"
                  />
                  <div>
                    <p className="font-semibold text-slate-900">
                      Entrega de Repuesto de Reemplazo (Cambio físico)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Autoriza entrega directa de unidad nueva equivalente.
                    </p>
                  </div>
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setDictamenTarget(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0D9488] px-4 py-2 font-semibold text-white hover:bg-[#0B7D72]"
                >
                  Confirmar Dictamen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Rechazar Solicitud */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3
                  id="reject-title"
                  className="text-sm font-bold text-slate-900"
                >
                  Rechazar Solicitud — {rejectTarget.rmaNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  Indica el motivo técnico del rechazo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                aria-label="Cerrar rechazo"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="space-y-4 p-5 text-xs">
              {rejectError && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 font-medium text-amber-900">
                  {rejectError}
                </div>
              )}

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Motivo técnico del rechazo *
                </span>
                <textarea
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Ej. Manipulación indebida o instalación incorrecta"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#7A1622] px-4 py-2 font-semibold text-white hover:bg-[#61111B]"
                >
                  Confirmar Rechazo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: Registrar Reclamo a Proveedor */}
      {claimTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="claim-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3
                  id="claim-title"
                  className="text-sm font-bold text-slate-900"
                >
                  Registrar Reclamo a Proveedor — {claimTarget.rmaNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  {claimTarget.sku} · {claimTarget.supplierName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClaimTarget(null)}
                aria-label="Cerrar reclamo"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmSupplierClaim}
              className="space-y-4 p-5 text-xs"
            >
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  N° de reclamo enviado al proveedor
                </span>
                <input
                  type="text"
                  value={claimNumber}
                  onChange={(e) => setClaimNumber(e.target.value)}
                  placeholder="Ej. REC-PROV-4425 (opcional si se autogenera)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900"
                />
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setClaimTarget(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#7A1622] px-4 py-2 font-semibold text-white hover:bg-[#61111B]"
                >
                  Guardar Reclamo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
