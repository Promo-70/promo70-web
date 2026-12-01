import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  History,
  MapPin,
  Search,
  X,
} from 'lucide-react'
import { Fragment, useMemo, useState, type FormEvent } from 'react'
import { HomologatedErrorAlert } from '../../common/components/homologated-error-alert'
import type { AppError } from '../../common/types/operational'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeData } from '../components/backoffice-data-store'
import type { KardexMovement } from '../types/inventory-system'
import { computeSellableStock } from '../utils/inventory'

type InventoryTab = 'EXISTENCIAS' | 'CONTEO'
type MovementFilter = 'ALL' | 'VENTA' | 'COMPRA' | 'RESERVA' | 'AJUSTE'

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const
type InventoryPageSize = (typeof PAGE_SIZE_OPTIONS)[number]

interface AuditBatchRecord {
  id: string
  date: string
  zone: string
  reviewedCount: number
  adjustedCount: number
  notes: string
}

const MOVEMENT_LABELS: Record<KardexMovement['type'], string> = {
  COMPRA: 'Compra',
  VENTA: 'Venta',
  RESERVA: 'Reserva',
  AJUSTE: 'Conteo / Ajuste',
  TRANSFERENCIA: 'Transferencia',
  DEVOLUCION: 'Devolución',
}

const MOVEMENT_FILTERS: ReadonlyArray<{
  value: MovementFilter
  label: string
}> = [
  { value: 'ALL', label: 'Todos' },
  { value: 'VENTA', label: 'Ventas' },
  { value: 'COMPRA', label: 'Compras' },
  { value: 'RESERVA', label: 'Reservas' },
  { value: 'AJUSTE', label: 'Daños / Ajustes' },
]

function createAuditTimestamp(): string {
  return new Date().toLocaleString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Pantalla BO-08: Control de Inventario y Existencias (/admin/inventario/kardex).
 */
export function InventoryKardexPage() {
  const { stockRows, kardex, recordBatchCycleCount } = useBackofficeData()
  const [activeTab, setActiveTab] = useState<InventoryTab>('EXISTENCIAS')

  // Tab 1: Existencias Actuales
  const [searchTerm, setSearchTerm] = useState('')
  const [pageSize, setPageSize] = useState<InventoryPageSize>(50)
  const [currentPage, setCurrentPage] = useState(1)
  const [expandedStockIds, setExpandedStockIds] = useState<
    Record<string, boolean>
  >({})
  const [movementFilters, setMovementFilters] = useState<
    Record<string, MovementFilter>
  >({})

  // Tab 2: Planilla de Conteo Físico por Pasillo
  const [zoneFilter, setZoneFilter] = useState('ALL')
  const [countSearch, setCountSearch] = useState('')
  const [countPageSize, setCountPageSize] = useState<InventoryPageSize>(50)
  const [countCurrentPage, setCountCurrentPage] = useState(1)
  const [countedOverrides, setCountedOverrides] = useState<
    Record<string, string>
  >({})
  const [batchNotes, setBatchNotes] = useState('')
  const [recentAudits, setRecentAudits] = useState<AuditBatchRecord[]>([
    {
      id: 'audit-init-01',
      date: 'Ayer, 05:30 p. m.',
      zone: 'Almacén A · Pasillo 02',
      reviewedCount: 2,
      adjustedCount: 0,
      notes: 'Conteo semanal de verificación sin diferencias',
    },
  ])

  const [error, setError] = useState<AppError | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const filteredStock = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) {
      return stockRows
    }
    return stockRows.filter(
      (r) =>
        r.sku.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.warehouse.toLowerCase().includes(q) ||
        r.aisle.toLowerCase().includes(q) ||
        r.shelf.toLowerCase().includes(q),
    )
  }, [stockRows, searchTerm])

  const totalStockCount = filteredStock.length
  const totalPages = Math.max(1, Math.ceil(totalStockCount / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const startIndex = (safePage - 1) * pageSize
  const paginatedStock = useMemo(
    () => filteredStock.slice(startIndex, startIndex + pageSize),
    [filteredStock, startIndex, pageSize],
  )
  const showingFrom = totalStockCount === 0 ? 0 : startIndex + 1
  const showingTo = Math.min(startIndex + pageSize, totalStockCount)

  const zoneOptions = useMemo(() => {
    const zones = new Set<string>()
    stockRows.forEach((row) => zones.add(`${row.warehouse} · ${row.aisle}`))
    return Array.from(zones).sort()
  }, [stockRows])

  const filteredCountRows = useMemo(() => {
    const q = countSearch.trim().toLowerCase()
    return stockRows.filter((row) => {
      const rowZone = `${row.warehouse} · ${row.aisle}`
      if (zoneFilter !== 'ALL' && rowZone !== zoneFilter) {
        return false
      }
      if (!q) {
        return true
      }
      return (
        row.sku.toLowerCase().includes(q) || row.name.toLowerCase().includes(q)
      )
    })
  }, [stockRows, zoneFilter, countSearch])

  const totalCountRows = filteredCountRows.length
  const totalCountPages = Math.max(
    1,
    Math.ceil(totalCountRows / countPageSize),
  )
  const safeCountPage = Math.min(countCurrentPage, totalCountPages)
  const countStartIndex = (safeCountPage - 1) * countPageSize
  const paginatedCountRows = useMemo(
    () =>
      filteredCountRows.slice(
        countStartIndex,
        countStartIndex + countPageSize,
      ),
    [filteredCountRows, countStartIndex, countPageSize],
  )
  const countShowingFrom = totalCountRows === 0 ? 0 : countStartIndex + 1
  const countShowingTo = Math.min(
    countStartIndex + countPageSize,
    totalCountRows,
  )

  const toggleExpandedRow = (stockId: string) => {
    setExpandedStockIds((prev) => ({
      ...prev,
      [stockId]: !prev[stockId],
    }))
  }

  const getCountedValue = (rowId: string, fallback: number): string => {
    return countedOverrides[rowId] ?? String(fallback)
  }

  const handleBatchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const entries: { stockId: string; countedQty: number }[] = []

    for (const row of filteredCountRows) {
      const raw = getCountedValue(row.id, row.physicalTotal)
      const numeric = Number(raw)
      if (!Number.isFinite(numeric) || numeric < 0) {
        setError({
          code: 'INV-003',
          title: 'Conteo físico inválido',
          message: `La cantidad física contada para ${row.sku} no puede ser negativa.`,
          severity: 'error',
        })
        return
      }
      const committed = row.reserved + row.damaged + row.custody
      if (numeric < committed) {
        setError({
          code: 'INV-004',
          title: 'Cantidad menor al stock comprometido',
          message: `El código ${row.sku} tiene ${committed} unidades comprometidas (reservadas/dañadas). Concilia esos pedidos antes de ajustar por debajo de ${committed}.`,
          severity: 'warning',
        })
        return
      }
      entries.push({ stockId: row.id, countedQty: numeric })
    }

    const adjustedCount = filteredCountRows.filter((row) => {
      const counted = Number(getCountedValue(row.id, row.physicalTotal))
      return counted !== row.physicalTotal
    }).length

    const zoneLabel =
      zoneFilter === 'ALL' ? 'Todos los pasillos' : zoneFilter
    setError(null)
    recordBatchCycleCount(entries, zoneLabel, batchNotes.trim())

    setRecentAudits((prev) => [
      {
        id: generateUuidV7(),
        date: createAuditTimestamp(),
        zone: zoneLabel,
        reviewedCount: entries.length,
        adjustedCount,
        notes: batchNotes.trim() || 'Conteo físico verificado en estante',
      },
      ...prev,
    ])

    setCountedOverrides({})
    setBatchNotes('')
    setNotice(
      `Conteo físico guardado para "${zoneLabel}": ${entries.length} repuesto(s) revisados y ${adjustedCount} diferencia(s) ajustadas.`,
    )
  }

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Control de Inventario y Existencias
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Existencias físicas por ubicación, disponibilidad real para venta,
            historial por repuesto y auditoría física.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Secciones de Inventario"
          className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
        >
          {(
            [
              { id: 'EXISTENCIAS', label: 'Existencias Actuales' },
              { id: 'CONTEO', label: 'Conteo Físico' },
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

      {/* Pestaña 1: Existencias Actuales con acordeón de movimientos */}
      {activeTab === 'EXISTENCIAS' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="relative max-w-lg">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value)
                  setCurrentPage(1)
                }}
                placeholder="Buscar por código, nombre del repuesto o ubicación en almacén..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="max-h-[520px] overflow-auto">
              <table className="w-full min-w-[880px] border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50">
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Código y Repuesto</th>
                    <th className="px-4 py-3">Ubicación Física</th>
                    <th className="px-3 py-3 text-right">Físico</th>
                    <th className="px-3 py-3 text-right">Reservado</th>
                    <th className="px-3 py-3 text-right">Dañado / Cust.</th>
                    <th className="px-4 py-3 text-right">Disponible</th>
                    <th className="px-4 py-3 text-right">Movimientos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paginatedStock.map((row) => {
                    const sellable = computeSellableStock(row)
                    const lowStock = sellable <= row.reorderPoint
                    const isExpanded = Boolean(expandedStockIds[row.id])
                    const movFilter = movementFilters[row.id] ?? 'ALL'

                    const rowMovements = kardex
                      .filter((m) => m.sku === row.sku)
                      .filter((m) => {
                        if (movFilter === 'ALL') {
                          return true
                        }
                        if (movFilter === 'AJUSTE') {
                          return (
                            m.type === 'AJUSTE' ||
                            m.type === 'TRANSFERENCIA' ||
                            m.type === 'DEVOLUCION'
                          )
                        }
                        return m.type === movFilter
                      })

                    return (
                      <Fragment key={row.id}>
                        <tr className="transition-colors hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-mono font-bold text-slate-900">
                              {row.sku}
                            </p>
                            <p className="text-[11px] text-slate-600">
                              {row.name}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                              <MapPin className="h-3.5 w-3.5 text-[#7A1622]" />
                              {row.warehouse} · {row.aisle} · {row.shelf} ·{' '}
                              {row.level}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right font-semibold tabular-nums text-slate-800">
                            {row.physicalTotal}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold tabular-nums text-amber-700">
                            {row.reserved}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-slate-600">
                            {row.damaged + row.custody}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 font-bold ${
                                lowStock
                                  ? 'bg-[#7A1622]/10 text-[#7A1622]'
                                  : 'bg-[#0D9488]/10 text-[#0D9488]'
                              }`}
                            >
                              {sellable} uds
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => toggleExpandedRow(row.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {isExpanded ? 'Ocultar' : 'Ver historial'}
                              </span>
                            </button>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={7} className="px-6 py-4">
                              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                                  <div className="flex items-center gap-2">
                                    <History className="h-4 w-4 text-[#0D9488]" />
                                    <h3 className="text-xs font-bold text-slate-900">
                                      Historial de Movimientos · {row.sku}
                                    </h3>
                                  </div>

                                  <div className="flex flex-wrap gap-1">
                                    {MOVEMENT_FILTERS.map((flt) => {
                                      const active = movFilter === flt.value
                                      return (
                                        <button
                                          key={flt.value}
                                          type="button"
                                          onClick={() =>
                                            setMovementFilters((prev) => ({
                                              ...prev,
                                              [row.id]: flt.value,
                                            }))
                                          }
                                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                                            active
                                              ? 'bg-[#7A1622] text-white'
                                              : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                                          }`}
                                        >
                                          {flt.label}
                                        </button>
                                      )
                                    })}
                                  </div>
                                </div>

                                {rowMovements.length === 0 ? (
                                  <p className="py-3 text-center text-xs text-slate-500">
                                    Sin movimientos registrados bajo este filtro.
                                  </p>
                                ) : (
                                  <div className="overflow-x-auto">
                                    <table className="w-full border-collapse text-left text-[11px]">
                                      <thead>
                                        <tr className="border-b border-slate-200 text-slate-500">
                                          <th className="py-2 pr-3 font-semibold">
                                            Fecha
                                          </th>
                                          <th className="py-2 pr-3 font-semibold">
                                            Tipo
                                          </th>
                                          <th className="py-2 pr-3 font-semibold">
                                            Documento origen
                                          </th>
                                          <th className="py-2 pr-3 text-right font-semibold">
                                            Movimiento
                                          </th>
                                          <th className="py-2 pr-3 text-right font-semibold">
                                            Saldo
                                          </th>
                                          <th className="py-2 font-semibold">
                                            Responsable
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {rowMovements.map((mov) => (
                                          <tr key={mov.id}>
                                            <td className="py-2 pr-3 text-slate-600">
                                              {mov.date}
                                            </td>
                                            <td className="py-2 pr-3">
                                              <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                                                {MOVEMENT_LABELS[mov.type]}
                                              </span>
                                            </td>
                                            <td className="py-2 pr-3 font-mono text-slate-700">
                                              {mov.referenceDoc}
                                            </td>
                                            <td
                                              className={`py-2 pr-3 text-right font-bold tabular-nums ${
                                                mov.quantityDelta >= 0
                                                  ? 'text-[#0D9488]'
                                                  : 'text-[#7A1622]'
                                              }`}
                                            >
                                              {mov.quantityDelta > 0
                                                ? `+${mov.quantityDelta}`
                                                : mov.quantityDelta}
                                            </td>
                                            <td className="py-2 pr-3 text-right font-bold tabular-nums text-slate-900">
                                              {mov.resultingBalance}
                                            </td>
                                            <td className="py-2 text-slate-600">
                                              {mov.userEmail}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}

                  {paginatedStock.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-sm text-slate-500"
                      >
                        No se encontraron repuestos con ese criterio.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Paginación estándar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
              <span>
                Mostrando{' '}
                <strong className="text-slate-900">
                  {showingFrom}–{showingTo}
                </strong>{' '}
                de <strong className="text-slate-900">{totalStockCount}</strong>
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
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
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
        </div>
      )}

      {/* Pestaña 2: Planilla de Conteo Físico por Pasillo + Historial */}
      {activeTab === 'CONTEO' && (
        <div className="space-y-5">
          <form
            onSubmit={handleBatchSubmit}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-[#7A1622]" />
                <h2 className="text-sm font-bold text-slate-900">
                  Planilla de Conteo Físico por Pasillo
                </h2>
              </div>
              <p className="text-xs text-slate-600">
                Selecciona un almacén o pasillo para verificar las cantidades
                físicas en estante y ajustar diferencias de inventario en lote.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Filtrar por almacén o pasillo"
                value={zoneFilter}
                onChange={(e) => {
                  setZoneFilter(e.target.value)
                  setCountCurrentPage(1)
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#7A1622] focus:outline-none"
              >
                <option value="ALL">Todos los pasillos</option>
                {zoneOptions.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>

              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={countSearch}
                  onChange={(e) => {
                    setCountSearch(e.target.value)
                    setCountCurrentPage(1)
                  }}
                  placeholder="Filtrar por código o nombre del repuesto..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200">
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50">
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-3">Repuesto y Ubicación</th>
                      <th className="px-4 py-3 text-right">
                        En Sistema (Físico)
                      </th>
                      <th className="px-4 py-3 text-center">
                        Contado en Estante
                      </th>
                      <th className="px-4 py-3 text-right">Diferencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {paginatedCountRows.map((row) => {
                      const val = getCountedValue(row.id, row.physicalTotal)
                      const diff = (Number(val) || 0) - row.physicalTotal
                      return (
                        <tr key={row.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-mono font-bold text-slate-900">
                              {row.sku}{' '}
                              <span className="font-sans font-semibold text-slate-800">
                                — {row.name}
                              </span>
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {row.warehouse} · {row.aisle} · {row.shelf} ·{' '}
                              {row.level}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-800">
                            {row.physicalTotal}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <input
                              type="number"
                              min="0"
                              required
                              aria-label={`Cantidad contada para ${row.sku}`}
                              value={val}
                              onChange={(e) =>
                                setCountedOverrides((prev) => ({
                                  ...prev,
                                  [row.id]: e.target.value,
                                }))
                              }
                              className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-center font-bold text-slate-900 focus:border-[#7A1622] focus:outline-none"
                            />
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                diff === 0
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : diff < 0
                                    ? 'bg-red-50 text-red-700'
                                    : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {diff > 0 ? `+${diff}` : diff}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Paginación de planilla de conteo */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
                <span>
                  Mostrando{' '}
                  <strong className="text-slate-900">
                    {countShowingFrom}–{countShowingTo}
                  </strong>{' '}
                  de{' '}
                  <strong className="text-slate-900">{totalCountRows}</strong>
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
                            setCountPageSize(size)
                            setCountCurrentPage(1)
                          }}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                            countPageSize === size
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
                      disabled={safeCountPage <= 1}
                      onClick={() =>
                        setCountCurrentPage((p) => Math.max(1, p - 1))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      disabled={safeCountPage >= totalCountPages}
                      onClick={() =>
                        setCountCurrentPage((p) =>
                          Math.min(totalCountPages, p + 1),
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Siguiente
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3 border-t border-slate-200 pt-4">
              <label className="min-w-[260px] flex-1 space-y-1 text-xs">
                <span className="font-semibold text-slate-700">
                  Observación / Motivo de auditoría
                </span>
                <input
                  type="text"
                  value={batchNotes}
                  onChange={(e) => setBatchNotes(e.target.value)}
                  placeholder="Ej. Conteo semanal Pasillo 02"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none"
                />
              </label>

              <button
                type="submit"
                className="rounded-lg bg-[#7A1622] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#61111B]"
              >
                Guardar Conteo y Ajustar Stock
              </button>
            </div>
          </form>

          {/* Historial de Últimos Conteos Físicos Realizados */}
          <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">
              Últimos Conteos Físicos Realizados
            </h3>

            <div className="divide-y divide-slate-200 text-xs">
              {recentAudits.map((audit) => (
                <div
                  key={audit.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-1"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {audit.zone}{' '}
                      <span className="font-normal text-slate-500">
                        · {audit.date}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-600">{audit.notes}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                      {audit.reviewedCount} revisados
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-semibold ${
                        audit.adjustedCount > 0
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {audit.adjustedCount} ajustados
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
