import { Eye, Loader2, RefreshCw, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  fetchAuditLogs,
  type BackendAuditLog,
} from '../../../common/api/domains/audit-api'
import { toHomologatedAppError } from '../../../common/api/graphql-client'
import { HomologatedErrorAlert } from '../../../common/components/homologated-error-alert'
import type { AppError } from '../../../common/types/operational'
import {
  AUDIT_ENTITY_OPTIONS,
  buildAuditDiffRows,
  formatAuditDateTime,
  getAuditActionBadgeClass,
  getAuditActionLabel,
  getAuditEntityLabel,
  getDefaultAuditDateRange,
  summarizeAuditRow,
  validateAuditDateRange,
} from '../../utils/audit-formatters'
import { useBackofficeAuth } from '../backoffice-auth-store'

type PageSizeOption = 10 | 20 | 50

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Panel de Bitácora de Auditoría conectado en solo lectura al servidor.
 */
export function AuditLogPanel() {
  const { accessToken } = useBackofficeAuth()

  const defaultRange = useMemo(() => getDefaultAuditDateRange(), [])
  const [from, setFrom] = useState(defaultRange.from)
  const [to, setTo] = useState(defaultRange.to)
  const [entityName, setEntityName] = useState('')
  const [search, setSearch] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<PageSizeOption>(20)

  const [logs, setLogs] = useState<BackendAuditLog[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<AppError | null>(null)
  const [selectedLog, setSelectedLog] = useState<BackendAuditLog | null>(null)

  const rangeErrors = useMemo(
    () => validateAuditDateRange(from, to),
    [from, to],
  )
  const hasRangeError = Boolean(rangeErrors.from || rangeErrors.to)
  const uuidFilter = useMemo(() => {
    const trimmed = search.trim()
    return UUID_REGEX.test(trimmed) ? trimmed : ''
  }, [search])

  // Consulta automática al cambiar fechas, módulo, UUID exacto, página o recarga manual
  useEffect(() => {
    if (hasRangeError) {
      return
    }
    if (!accessToken) {
      setLogs([])
      setTotal(0)
      setError({
        code: 'AUTH-401',
        title: 'Sesión requerida',
        message: 'Inicia sesión para consultar la bitácora de auditoría.',
        severity: 'warning',
      })
      return
    }

    const controller = new AbortController()
    let active = true
    setLoading(true)
    setError(null)

    const filterPayload = {
      from: `${from}T00:00:00.000Z`,
      to: `${to}T23:59:59.999Z`,
      ...(entityName ? { entityName } : {}),
      ...(uuidFilter ? { entityPublicId: uuidFilter } : {}),
    }

    void fetchAuditLogs({
      filter: filterPayload,
      skip: (page - 1) * pageSize,
      take: pageSize,
      accessToken,
      signal: controller.signal,
    })
      .then((result) => {
        if (!active || controller.signal.aborted) {
          return
        }
        setLogs(result.logs)
        setTotal(result.total)
      })
      .catch((err: unknown) => {
        if (!active || controller.signal.aborted) {
          return
        }
        setLogs([])
        setTotal(0)
        setError(
          toHomologatedAppError(
            err,
            'No se pudo cargar la bitácora de auditoría.',
          ),
        )
      })
      .finally(() => {
        if (active && !controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [
    accessToken,
    from,
    to,
    entityName,
    uuidFilter,
    hasRangeError,
    page,
    pageSize,
    refreshTick,
  ])

  const visibleLogs = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query || uuidFilter) {
      return logs
    }
    return logs.filter((log) => {
      const fields = [
        log.user?.fullName ?? '',
        log.user?.username ?? '',
        log.user?.email ?? '',
        log.reason ?? '',
        log.entityName,
        getAuditEntityLabel(log.entityName),
        log.action,
        getAuditActionLabel(log.action),
        log.entityPublicId,
      ]
      return fields.some((field) => field.toLowerCase().includes(query))
    })
  }, [logs, search, uuidFilter])

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const startIdx = total === 0 ? 0 : (page - 1) * pageSize + 1
  const endIdx = Math.min(page * pageSize, total)

  const selectedDiffRows = useMemo(
    () => (selectedLog ? buildAuditDiffRows(selectedLog) : []),
    [selectedLog],
  )

  return (
    <section className="flex w-full flex-col rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Encabezado y barra compacta de filtros */}
      <div className="space-y-3 p-5 pb-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Registro de Eventos y Cambios ({total})
          </h2>
          <p className="text-xs text-slate-500">
            Consulta registros inalterables por ventana de fechas (máximo 31
            días).
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5 text-xs">
          <label className="min-w-[220px] flex-1 space-y-1">
            <span className="block font-semibold text-slate-700">Buscar</span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  if (UUID_REGEX.test(e.target.value.trim()) || uuidFilter) {
                    setPage(1)
                  }
                }}
                placeholder="Buscar por usuario, motivo, módulo o ID..."
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-slate-900 outline-none focus:border-[#7A1622]"
              />
            </div>
          </label>

          <label className="w-48 space-y-1">
            <span className="block font-semibold text-slate-700">Módulo</span>
            <select
              value={entityName}
              onChange={(e) => {
                setEntityName(e.target.value)
                setPage(1)
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900 outline-none focus:border-[#7A1622]"
            >
              <option value="">Todos los módulos</option>
              {AUDIT_ENTITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="w-36 space-y-1">
            <span className="block font-semibold text-slate-700">Desde</span>
            <input
              type="date"
              value={from}
              aria-invalid={Boolean(rangeErrors.from)}
              onChange={(e) => {
                setFrom(e.target.value)
                setPage(1)
              }}
              className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-slate-900 outline-none ${
                rangeErrors.from
                  ? 'border-[#6B0F1A] ring-1 ring-[#6B0F1A]/20'
                  : 'border-slate-300 focus:border-[#7A1622]'
              }`}
            />
            {rangeErrors.from && (
              <p className="text-[11px] font-medium text-[#6B0F1A]">
                {rangeErrors.from}
              </p>
            )}
          </label>

          <label className="w-36 space-y-1">
            <span className="block font-semibold text-slate-700">Hasta</span>
            <input
              type="date"
              value={to}
              aria-invalid={Boolean(rangeErrors.to)}
              onChange={(e) => {
                setTo(e.target.value)
                setPage(1)
              }}
              className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-slate-900 outline-none ${
                rangeErrors.to
                  ? 'border-[#6B0F1A] ring-1 ring-[#6B0F1A]/20'
                  : 'border-slate-300 focus:border-[#7A1622]'
              }`}
            />
            {rangeErrors.to && (
              <p className="text-[11px] font-medium text-[#6B0F1A]">
                {rangeErrors.to}
              </p>
            )}
          </label>

          <button
            type="button"
            disabled={loading || hasRangeError}
            onClick={() => setRefreshTick((tick) => tick + 1)}
            title="Actualizar registros"
            aria-label="Actualizar registros"
            className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? 'animate-spin text-[#7A1622]' : ''}`}
            />
          </button>
        </div>
      </div>

      {error && (
        <div className="px-5 pb-4">
          <HomologatedErrorAlert
            error={error}
            onAction={() => setRefreshTick((tick) => tick + 1)}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      {/* Tabla server-side (sin scroll interno, igual que Catálogo) */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-[#7A1622]" />
          <span>Cargando registros de auditoría...</span>
        </div>
      ) : (
        <div className="overflow-x-auto border-t border-slate-100">
          <table className="w-full table-fixed divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="w-[15%] px-3 py-2.5">Fecha / Hora</th>
                <th className="w-[20%] px-3 py-2.5">Usuario</th>
                <th className="w-[13%] px-3 py-2.5">Acción</th>
                <th className="w-[16%] px-3 py-2.5">Módulo</th>
                <th className="w-[26%] px-3 py-2.5">Motivo / Resumen</th>
                <th className="w-[10%] px-3 py-2.5 text-right">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {visibleLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-xs text-slate-500"
                  >
                    No se encontraron registros en el rango y filtros
                    seleccionados.
                  </td>
                </tr>
              ) : (
                visibleLogs.map((log) => (
                  <tr key={log.publicId} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">
                      {formatAuditDateTime(log.createdAt)}
                    </td>
                    <td className="truncate px-3 py-2.5">
                      {log.user ? (
                        <>
                          <p className="truncate font-semibold text-slate-900">
                            {log.user.fullName}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            @{log.user.username}
                          </p>
                        </>
                      ) : (
                        <span className="font-medium text-slate-500">
                          Sistema
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${getAuditActionBadgeClass(log.action)}`}
                      >
                        {getAuditActionLabel(log.action)}
                      </span>
                    </td>
                    <td className="truncate px-3 py-2.5 font-medium text-slate-700">
                      {getAuditEntityLabel(log.entityName)}
                    </td>
                    <td className="truncate px-3 py-2.5 text-slate-700">
                      {summarizeAuditRow(log)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#0D9488] hover:text-[#0D9488]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Ver</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Barra de paginación fija al fondo (igual que Catálogo, evitando el botón QA) */}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-slate-200 bg-white/95 px-5 py-3 pr-32 text-xs text-slate-600 backdrop-blur-sm">
        <span>
          Mostrando{' '}
          <strong className="text-slate-900">
            {startIdx}–{endIdx}
          </strong>{' '}
          de <strong className="text-slate-900">{total}</strong>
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
                  setPageSize(size)
                  setPage(1)
                }}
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
              disabled={page <= 1 || loading}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              Anterior
            </button>
            <span className="font-mono text-[11px] text-slate-500">
              {page}/{totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>

      {/* Modal de detalle con comparativa legible Valor anterior vs Valor nuevo */}
      {selectedLog &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-detail-title"
          >
            <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-6 py-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A1622]">
                    Detalle de Auditoría
                  </p>
                  <h3
                    id="audit-detail-title"
                    className="text-base font-bold text-slate-900"
                  >
                    {getAuditActionLabel(selectedLog.action)} ·{' '}
                    {getAuditEntityLabel(selectedLog.entityName)}
                  </h3>
                  <p className="font-mono text-[11px] text-slate-500">
                    {formatAuditDateTime(selectedLog.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  aria-label="Cerrar detalle de auditoría"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 overflow-y-auto p-6 text-xs">
                <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-400">
                      Usuario responsable
                    </p>
                    {selectedLog.user ? (
                      <>
                        <p className="font-bold text-slate-900">
                          {selectedLog.user.fullName}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          @{selectedLog.user.username} ·{' '}
                          {selectedLog.user.email}
                        </p>
                      </>
                    ) : (
                      <p className="font-semibold text-slate-700">Sistema</p>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-400">
                      ID del documento
                    </p>
                    <p className="break-all font-mono text-[11px] text-slate-700">
                      {selectedLog.entityPublicId}
                    </p>
                  </div>
                </div>

                {selectedLog.reason && (
                  <p className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700">
                    <strong className="text-slate-900">Motivo:</strong>{' '}
                    {selectedLog.reason}
                  </p>
                )}

                {selectedDiffRows.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                    Este evento no registró valores anteriores ni nuevos.
                  </p>
                ) : (
                  <div className="max-h-[40vh] overflow-y-auto rounded-xl border border-slate-200">
                    <table className="w-full table-fixed divide-y divide-slate-200 text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                        <tr>
                          <th className="w-[26%] px-3 py-2">Campo</th>
                          <th className="w-[37%] px-3 py-2">Valor anterior</th>
                          <th className="w-[37%] px-3 py-2">Valor nuevo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {selectedDiffRows.map((row) => (
                          <tr
                            key={row.key}
                            className={row.changed ? 'bg-amber-50/40' : ''}
                          >
                            <td className="break-words px-3 py-2 font-mono text-[11px] font-semibold text-slate-700">
                              {row.key}
                            </td>
                            <td className="whitespace-pre-wrap break-words px-3 py-2 font-mono text-[11px] text-slate-600">
                              {row.oldText}
                            </td>
                            <td className="whitespace-pre-wrap break-words px-3 py-2 font-mono text-[11px] font-medium text-slate-900">
                              {row.newText}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedLog(null)}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  )
}
