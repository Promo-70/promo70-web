import {
  Building2,
  CheckCircle2,
  Lock,
  Search,
  Settings,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import { StaffManagementPanel } from '../components/system/staff-management-panel'
import { ROLE_LABELS } from '../data/navigation'

type SystemTab = 'USUARIOS' | 'PARAMETROS' | 'AUDITORIA'
type PageSizeOption = 10 | 20 | 50

/**
 * Pantalla BO-12: Configuración, Usuarios y Auditoría (/admin/sistema/auditoria).
 */
export function SystemAuditPage() {
  const { user } = useBackofficeAuth()
  const {
    auditLogs,
    systemParams,
    updateSystemParams,
    recordAuditEvent,
  } = useBackofficeData()
  const isReadOnlyAuditor = user?.role === 'AUDITOR'

  const [activeTab, setActiveTab] = useState<SystemTab>('USUARIOS')
  const [notice, setNotice] = useState<string | null>(null)

  // Parámetros del negocio (operativos + fiscales)
  const [reservationMinutes, setReservationMinutes] = useState(() =>
    String(systemParams.reservationMinutes),
  )
  const [minMarginPercent, setMinMarginPercent] = useState(() =>
    String(systemParams.minMarginPercent),
  )
  const [quoteValidityDays, setQuoteValidityDays] = useState('7')
  const [defaultMinStockAlert, setDefaultMinStockAlert] = useState('5')
  const [companyLegalName, setCompanyLegalName] = useState(
    'Karsys Motriz Repuestos y Soluciones C.A.',
  )
  const [companyRif, setCompanyRif] = useState('J-40918273-4')
  const [companyFiscalAddress, setCompanyFiscalAddress] = useState(
    'Av. Principal de Los Ruices, Edif. Karsys, Piso 1, Caracas',
  )
  const [ivaRatePercent, setIvaRatePercent] = useState('16')
  const [igtfRatePercent, setIgtfRatePercent] = useState('3')

  // Bitácora de Auditoría
  const [auditSearch, setAuditSearch] = useState('')
  const [auditActionFilter, setAuditActionFilter] = useState('ALL')
  const [auditPage, setAuditPage] = useState(1)
  const [auditPageSize, setAuditPageSize] = useState<PageSizeOption>(10)

  const uniqueAuditActions = useMemo(() => {
    const set = new Set<string>()
    for (const log of auditLogs) {
      set.add(log.action)
    }
    return Array.from(set)
  }, [auditLogs])

  const paginatedLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase()
    const filtered = auditLogs.filter((log) => {
      if (auditActionFilter !== 'ALL' && log.action !== auditActionFilter) {
        return false
      }
      if (!q) {
        return true
      }
      return (
        log.userEmail.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.entity.toLowerCase().includes(q) ||
        log.diffSummary.toLowerCase().includes(q)
      )
    })
    const totalCount = filtered.length
    const totalPages = Math.max(1, Math.ceil(totalCount / auditPageSize))
    const currentPage = Math.min(auditPage, totalPages)
    const start = (currentPage - 1) * auditPageSize
    return {
      rows: filtered.slice(start, start + auditPageSize),
      totalCount,
      totalPages,
      currentPage,
      startIdx: totalCount === 0 ? 0 : start + 1,
      endIdx: Math.min(start + auditPageSize, totalCount),
    }
  }, [auditLogs, auditSearch, auditActionFilter, auditPage, auditPageSize])

  const handleSaveParameters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isReadOnlyAuditor) {
      return
    }
    updateSystemParams(
      Number(reservationMinutes) || 120,
      Number(minMarginPercent) || 20,
    )
    recordAuditEvent(
      'Actualización de Datos Fiscales',
      'Parámetros del Negocio',
      `${companyLegalName} (${companyRif}) · IVA ${ivaRatePercent}% · IGTF ${igtfRatePercent}% · Cotiz. ${quoteValidityDays}d`,
    )
    setNotice(
      `Configuración operativa y fiscal guardada (IVA ${ivaRatePercent}%, IGTF ${igtfRatePercent}%, reserva ${reservationMinutes} min).`,
    )
  }

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Configuración, Usuarios y Auditoría
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Control de accesos por rol, parámetros operativos y fiscales del
            negocio, y bitácora de auditoría.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Secciones de Configuración y Auditoría"
          className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1"
        >
          {(
            [
              { id: 'USUARIOS', label: 'Usuarios y Roles' },
              { id: 'PARAMETROS', label: 'Parámetros del Negocio' },
              { id: 'AUDITORIA', label: 'Bitácora de Auditoría' },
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
        <div className="flex items-center justify-between rounded-xl border border-[#0D9488]/30 bg-[#0D9488]/10 px-4 py-2.5 text-xs font-medium text-slate-800">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#0D9488]" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Cerrar aviso"
            className="rounded p-0.5 text-slate-500 hover:bg-white/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Pestaña 1: Usuarios y Roles */}
      {activeTab === 'USUARIOS' && <StaffManagementPanel />}

      {/* Pestaña 2: Parámetros del Negocio */}
      {activeTab === 'PARAMETROS' && (
        <form onSubmit={handleSaveParameters} className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Columna Izquierda: Parámetros Operativos y Comerciales */}
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-[#7A1622]" />
                <h2 className="text-sm font-bold text-slate-900">
                  Parámetros Operativos y Comerciales
                </h2>
              </div>

              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Tiempo de expiración de reserva web (minutos)
                  </span>
                  <input
                    type="number"
                    min="15"
                    disabled={isReadOnlyAuditor}
                    value={reservationMinutes}
                    onChange={(e) => setReservationMinutes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 disabled:bg-slate-50"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Margen bruto mínimo permitido (%)
                  </span>
                  <input
                    type="number"
                    min="5"
                    max="80"
                    disabled={isReadOnlyAuditor}
                    value={minMarginPercent}
                    onChange={(e) => setMinMarginPercent(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 disabled:bg-slate-50"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Días de vigencia de cotizaciones
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    disabled={isReadOnlyAuditor}
                    value={quoteValidityDays}
                    onChange={(e) => setQuoteValidityDays(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 disabled:bg-slate-50"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Alerta de stock mínimo por defecto (unidades)
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    disabled={isReadOnlyAuditor}
                    value={defaultMinStockAlert}
                    onChange={(e) => setDefaultMinStockAlert(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 disabled:bg-slate-50"
                  />
                </label>
              </div>
            </section>

            {/* Columna Derecha: Datos Fiscales y Tributarios */}
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#0D9488]" />
                <h2 className="text-sm font-bold text-slate-900">
                  Datos Fiscales y Tributarios
                </h2>
              </div>

              <div className="space-y-3 text-xs">
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block space-y-1 sm:col-span-2">
                    <span className="font-semibold text-slate-700">
                      Razón Social de la Empresa
                    </span>
                    <input
                      type="text"
                      disabled={isReadOnlyAuditor}
                      value={companyLegalName}
                      onChange={(e) => setCompanyLegalName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 disabled:bg-slate-50"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">
                      RIF Fiscal
                    </span>
                    <input
                      type="text"
                      disabled={isReadOnlyAuditor}
                      value={companyRif}
                      onChange={(e) => setCompanyRif(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 disabled:bg-slate-50"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Dirección Fiscal
                  </span>
                  <input
                    type="text"
                    disabled={isReadOnlyAuditor}
                    value={companyFiscalAddress}
                    onChange={(e) => setCompanyFiscalAddress(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 disabled:bg-slate-50"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">
                      Alícuota IVA General (%)
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="30"
                      disabled={isReadOnlyAuditor}
                      value={ivaRatePercent}
                      onChange={(e) => setIvaRatePercent(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 disabled:bg-slate-50"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">
                      Alícuota IGTF Divisas (%)
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      disabled={isReadOnlyAuditor}
                      value={igtfRatePercent}
                      onChange={(e) => setIgtfRatePercent(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900 disabled:bg-slate-50"
                    />
                  </label>
                </div>
              </div>
            </section>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isReadOnlyAuditor}
              className="rounded-lg bg-[#7A1622] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B] disabled:opacity-50"
            >
              Guardar Configuración
            </button>
          </div>
        </form>
      )}

      {/* Pestaña 3: Bitácora de Auditoría */}
      {activeTab === 'AUDITORIA' && (
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative min-w-[230px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={auditSearch}
                  onChange={(e) => {
                    setAuditSearch(e.target.value)
                    setAuditPage(1)
                  }}
                  placeholder="Filtrar por usuario, módulo o detalle..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900"
                />
              </div>

              <select
                aria-label="Filtrar por tipo de acción"
                value={auditActionFilter}
                onChange={(e) => {
                  setAuditActionFilter(e.target.value)
                  setAuditPage(1)
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
              >
                <option value="ALL">Todas las acciones</option>
                {uniqueAuditActions.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
              <Lock className="h-3.5 w-3.5 text-[#7A1622]" />
              Historial Inalterable (Solo lectura)
            </span>
          </div>

          <div className="max-h-[460px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Fecha / Hora</th>
                  <th className="px-4 py-2.5">Usuario / Rol</th>
                  <th className="px-4 py-2.5">Acción</th>
                  <th className="px-4 py-2.5">Módulo</th>
                  <th className="px-4 py-2.5">Detalle del Cambio</th>
                  <th className="px-4 py-2.5">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedLogs.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-xs text-slate-500"
                    >
                      No hay registros en la bitácora que coincidan con el
                      filtro.
                    </td>
                  </tr>
                ) : (
                  paginatedLogs.rows.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-slate-600">
                        {log.timestamp}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {log.userEmail}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {ROLE_LABELS[log.role]}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#7A1622]">
                        {log.action}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{log.entity}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {log.diffSummary}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-500">
                        {log.ipAddress}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Mostrando{' '}
              <strong className="text-slate-900">
                {paginatedLogs.startIdx}–{paginatedLogs.endIdx}
              </strong>{' '}
              de{' '}
              <strong className="text-slate-900">
                {paginatedLogs.totalCount}
              </strong>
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
                    onClick={() => {
                      setAuditPageSize(size)
                      setAuditPage(1)
                    }}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      auditPageSize === size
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
                  disabled={paginatedLogs.currentPage <= 1}
                  onClick={() => setAuditPage(paginatedLogs.currentPage - 1)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Anterior
                </button>
                <span className="font-mono text-[11px] text-slate-500">
                  {paginatedLogs.currentPage}/{paginatedLogs.totalPages}
                </span>
                <button
                  type="button"
                  disabled={
                    paginatedLogs.currentPage >= paginatedLogs.totalPages
                  }
                  onClick={() => setAuditPage(paginatedLogs.currentPage + 1)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Siguiente
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

    </div>
  )
}
