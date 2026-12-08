import {
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import { ROLE_LABELS } from '../data/navigation'
import type { InternalRole } from '../types/auth'

type SystemTab = 'USUARIOS' | 'PARAMETROS' | 'AUDITORIA'
type PageSizeOption = 10 | 20 | 50

interface RoleDefinition {
  id: string
  name: string
  description: string
  mappedInternalRole: InternalRole
  isSystemDefault: boolean
  permissions: string[]
}

const ALL_PERMISSION_MODULES: ReadonlyArray<string> = [
  'Punto de Venta',
  'Catálogo y Precios',
  'Tasa BCV',
  'Caja y Conciliación',
  'Facturación Fiscal',
  'Cuentas por Cobrar',
  'Control de Inventario',
  'Entradas y Salidas',
  'Compras y Proveedores',
  'Garantías y Devoluciones',
  'Configuración y Auditoría',
]

const INITIAL_ROLE_DEFINITIONS: ReadonlyArray<RoleDefinition> = [
  {
    id: 'role-admin',
    name: 'Administrador General',
    description: 'Acceso total a operaciones, finanzas, inventario y configuración.',
    mappedInternalRole: 'ADMIN_SISTEMA',
    isSystemDefault: true,
    permissions: [...ALL_PERMISSION_MODULES],
  },
  {
    id: 'role-finanzas',
    name: 'Supervisor de Finanzas',
    description: 'Control de tasa oficial, conciliación, facturación y cobranzas.',
    mappedInternalRole: 'SUPERVISOR_FINANZAS',
    isSystemDefault: true,
    permissions: [
      'Tasa BCV',
      'Caja y Conciliación',
      'Facturación Fiscal',
      'Cuentas por Cobrar',
      'Compras y Proveedores',
    ],
  },
  {
    id: 'role-vendedor',
    name: 'Vendedor de Mostrador',
    description: 'Atención en mostrador, cotizaciones y consulta de catálogo.',
    mappedInternalRole: 'VENDEDOR_MOSTRADOR',
    isSystemDefault: true,
    permissions: [
      'Punto de Venta',
      'Catálogo y Precios',
      'Garantías y Devoluciones',
    ],
  },
  {
    id: 'role-almacen',
    name: 'Almacenista',
    description: 'Recepción de compras, transferencias, conteo físico y despacho.',
    mappedInternalRole: 'ALMACENISTA',
    isSystemDefault: true,
    permissions: [
      'Control de Inventario',
      'Entradas y Salidas',
      'Compras y Proveedores',
    ],
  },
  {
    id: 'role-auditor',
    name: 'Auditor',
    description: 'Supervisión de solo lectura sobre bitácora y movimientos.',
    mappedInternalRole: 'AUDITOR',
    isSystemDefault: true,
    permissions: ['Configuración y Auditoría', 'Control de Inventario'],
  },
]

/**
 * Pantalla BO-12: Configuración, Usuarios y Auditoría (/admin/sistema/auditoria).
 */
export function SystemAuditPage() {
  const { user } = useBackofficeAuth()
  const {
    auditLogs,
    systemUsers: users,
    systemParams,
    addSystemUser,
    toggleSystemUserActive,
    updateSystemUserRole,
    updateSystemParams,
    recordAuditEvent,
  } = useBackofficeData()
  const isReadOnlyAuditor = user?.role === 'AUDITOR'

  const [activeTab, setActiveTab] = useState<SystemTab>('USUARIOS')
  const [notice, setNotice] = useState<string | null>(null)

  // Roles y matriz de permisos
  const [roles, setRoles] = useState<RoleDefinition[]>(() => [
    ...INITIAL_ROLE_DEFINITIONS,
  ])
  const [userRoleLabels, setUserRoleLabels] = useState<Record<string, string>>(
    {},
  )
  const [roleModalOpen, setRoleModalOpen] = useState(false)
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null)
  const [roleNameInput, setRoleNameInput] = useState('')
  const [roleDescInput, setRoleDescInput] = useState('')
  const [rolePermissionsInput, setRolePermissionsInput] = useState<string[]>([])
  const [roleFormError, setRoleFormError] = useState<string | null>(null)

  // Nuevo operador
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newRoleId, setNewRoleId] = useState(INITIAL_ROLE_DEFINITIONS[2].id)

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

  const openCreateRoleModal = () => {
    setEditingRoleId(null)
    setRoleNameInput('')
    setRoleDescInput('')
    setRolePermissionsInput(['Punto de Venta', 'Catálogo y Precios'])
    setRoleFormError(null)
    setRoleModalOpen(true)
  }

  const openEditRoleModal = (role: RoleDefinition) => {
    setEditingRoleId(role.id)
    setRoleNameInput(role.name)
    setRoleDescInput(role.description)
    setRolePermissionsInput([...role.permissions])
    setRoleFormError(null)
    setRoleModalOpen(true)
  }

  const togglePermissionModule = (moduleName: string) => {
    setRolePermissionsInput((prev) =>
      prev.includes(moduleName)
        ? prev.filter((item) => item !== moduleName)
        : [...prev, moduleName],
    )
  }

  const handleSaveRole = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isReadOnlyAuditor) {
      return
    }
    const trimmedName = roleNameInput.trim()
    if (!trimmedName) {
      setRoleFormError('Ingresa el nombre del rol.')
      return
    }
    if (rolePermissionsInput.length === 0) {
      setRoleFormError('Selecciona al menos un módulo permitido.')
      return
    }

    if (editingRoleId) {
      setRoles((prev) =>
        prev.map((r) =>
          r.id === editingRoleId
            ? {
                ...r,
                name: trimmedName,
                description:
                  roleDescInput.trim() || 'Rol con permisos personalizados.',
                permissions: [...rolePermissionsInput],
              }
            : r,
        ),
      )
      recordAuditEvent(
        'Actualización de Rol',
        'Usuarios y Roles',
        `Rol "${trimmedName}" actualizado (${rolePermissionsInput.length} módulos)`,
      )
      setNotice(`Permisos del rol "${trimmedName}" actualizados.`)
    } else {
      const createdId = `role-custom-${generateUuidV7().slice(0, 8)}`
      const newRoleDef: RoleDefinition = {
        id: createdId,
        name: trimmedName,
        description:
          roleDescInput.trim() || 'Rol personalizado creado por administración.',
        mappedInternalRole: 'VENDEDOR_MOSTRADOR',
        isSystemDefault: false,
        permissions: [...rolePermissionsInput],
      }
      setRoles((prev) => [...prev, newRoleDef])
      setNewRoleId(createdId)
      recordAuditEvent(
        'Creación de Rol',
        'Usuarios y Roles',
        `Rol "${trimmedName}" creado con ${rolePermissionsInput.length} módulos habilitados`,
      )
      setNotice(
        `Rol "${trimmedName}" creado y disponible para asignar a operadores.`,
      )
    }

    setRoleModalOpen(false)
  }

  const handleAddUser = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isReadOnlyAuditor || !newName.trim() || !newEmail.trim()) {
      return
    }
    const chosenRole = roles.find((r) => r.id === newRoleId) ?? roles[0]
    const cleanEmail = newEmail.trim().toLowerCase()
    addSystemUser(newName.trim(), cleanEmail, chosenRole.mappedInternalRole)
    setUserRoleLabels((prev) => ({ ...prev, [cleanEmail]: chosenRole.name }))
    setNotice(
      `Operador ${newName.trim()} registrado con el rol "${chosenRole.name}".`,
    )
    setNewName('')
    setNewEmail('')
  }

  const handleInlineRoleChange = (
    userId: string,
    userEmail: string,
    selectedRoleId: string,
  ) => {
    if (isReadOnlyAuditor) {
      return
    }
    const chosenRole = roles.find((r) => r.id === selectedRoleId)
    if (!chosenRole) {
      return
    }
    updateSystemUserRole(
      userId,
      chosenRole.mappedInternalRole,
      chosenRole.name,
    )
    setUserRoleLabels((prev) => ({ ...prev, [userEmail]: chosenRole.name }))
    setNotice(
      `Rol de ${userEmail} actualizado a "${chosenRole.name}" y registrado en la bitácora.`,
    )
  }

  const handleToggleUserActive = (id: string, fullName: string, wasActive: boolean) => {
    if (isReadOnlyAuditor) {
      return
    }
    toggleSystemUserActive(id)
    setNotice(
      `Operador ${fullName} marcado como ${wasActive ? 'Suspendido' : 'Activo'}.`,
    )
  }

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
      {activeTab === 'USUARIOS' && (
        <div className="space-y-5">
          {/* Sub-bloque de Roles y Permisos */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#7A1622]" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Roles y Permisos por Módulo
                  </h2>
                  <p className="text-xs text-slate-500">
                    Roles precargados y personalizados con matriz de accesos.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isReadOnlyAuditor}
                onClick={openCreateRoleModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B7D72] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>+ Crear Nuevo Rol</span>
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {roles.map((role) => (
                <div
                  key={role.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8F9FA] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900">
                          {role.name}
                        </h3>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {role.description}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          role.isSystemDefault
                            ? 'bg-slate-200/70 text-slate-700'
                            : 'bg-[#0D9488]/15 text-[#0D9488]'
                        }`}
                      >
                        {role.isSystemDefault ? 'Precargado' : 'Personalizado'}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1">
                      {role.permissions.slice(0, 5).map((perm) => (
                        <span
                          key={perm}
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700"
                        >
                          {perm}
                        </span>
                      ))}
                      {role.permissions.length > 5 && (
                        <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          +{role.permissions.length - 5} más
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5">
                    <span className="text-[11px] font-medium text-slate-500">
                      {role.permissions.length} módulos habilitados
                    </span>
                    <button
                      type="button"
                      disabled={isReadOnlyAuditor}
                      onClick={() => openEditRoleModal(role)}
                      className="text-[11px] font-semibold text-[#7A1622] hover:underline disabled:opacity-45"
                    >
                      Editar permisos
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Gestión de Operadores Internos */}
          <div className="grid gap-5 lg:grid-cols-12">
            <form
              onSubmit={handleAddUser}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4"
            >
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[#7A1622]" />
                <h2 className="text-sm font-bold text-slate-900">
                  Registrar Operador
                </h2>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700">
                  Nombre completo *
                </span>
                <input
                  type="text"
                  required
                  disabled={isReadOnlyAuditor}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej. Luisana Martínez"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 disabled:bg-slate-50"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700">
                  Correo corporativo *
                </span>
                <input
                  type="email"
                  required
                  disabled={isReadOnlyAuditor}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="operador@karsys.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 disabled:bg-slate-50"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700">
                  Rol asignado *
                </span>
                <select
                  disabled={isReadOnlyAuditor}
                  value={newRoleId}
                  onChange={(e) => setNewRoleId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 disabled:bg-slate-50"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="submit"
                disabled={isReadOnlyAuditor}
                className="w-full rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#61111B] disabled:opacity-50"
              >
                Registrar Operador
              </button>
            </form>

            <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Users className="h-4 w-4 text-[#0D9488]" />
                <span>Directorio de Operadores ({users.length})</span>
              </div>

              <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
                {users.map((u) => {
                  const customLabel = userRoleLabels[u.email]
                  const matchedRoleDef =
                    roles.find((r) => r.name === customLabel) ??
                    roles.find((r) => r.mappedInternalRole === u.role) ??
                    roles[0]

                  return (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8F9FA] p-3.5 text-xs"
                    >
                      <div className="min-w-[180px] flex-1">
                        <p className="text-sm font-bold text-slate-900">
                          {u.fullName}
                        </p>
                        <p className="text-slate-500">
                          {u.email} ·{' '}
                          <span className="font-semibold text-slate-700">
                            {customLabel ?? ROLE_LABELS[u.role]}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Rol de ${u.fullName}`}
                          disabled={isReadOnlyAuditor}
                          value={matchedRoleDef.id}
                          onChange={(e) =>
                            handleInlineRoleChange(
                              u.id,
                              u.email,
                              e.target.value,
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 disabled:bg-slate-100"
                        >
                          {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          disabled={isReadOnlyAuditor}
                          onClick={() =>
                            handleToggleUserActive(u.id, u.fullName, u.isActive)
                          }
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                            u.isActive
                              ? 'bg-[#0D9488]/15 text-[#0D9488] hover:bg-[#0D9488]/25'
                              : 'bg-red-100 text-red-700 hover:bg-red-200'
                          }`}
                        >
                          {u.isActive ? 'Activo' : 'Suspendido'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          </div>
        </div>
      )}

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

      {/* Modal: Crear / Editar Rol y Matriz de Permisos */}
      {roleModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="role-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#0D9488]" />
                <h3
                  id="role-modal-title"
                  className="text-sm font-bold text-slate-900"
                >
                  {editingRoleId ? 'Editar Permisos de Rol' : 'Crear Nuevo Rol'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                aria-label="Cerrar modal de rol"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRole} className="space-y-4 p-5 text-xs">
              {roleFormError && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 font-medium text-amber-900">
                  {roleFormError}
                </div>
              )}

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Nombre del Rol *
                </span>
                <input
                  type="text"
                  value={roleNameInput}
                  onChange={(e) => setRoleNameInput(e.target.value)}
                  placeholder="Ej. Jefe de Mostrador"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Descripción
                </span>
                <input
                  type="text"
                  value={roleDescInput}
                  onChange={(e) => setRoleDescInput(e.target.value)}
                  placeholder="Breve resumen de responsabilidades del rol"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </label>

              <div className="space-y-2">
                <p className="font-semibold text-slate-700">
                  Módulos y Acciones Permitidas *
                </p>
                <div className="grid max-h-56 gap-2 overflow-y-auto rounded-xl border border-slate-200 bg-[#F8F9FA] p-3 sm:grid-cols-2">
                  {ALL_PERMISSION_MODULES.map((mod) => {
                    const checked = rolePermissionsInput.includes(mod)
                    return (
                      <label
                        key={mod}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePermissionModule(mod)}
                          className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0D9488]"
                        />
                        <span className="font-medium text-slate-800">{mod}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0D9488] px-4 py-2 font-semibold text-white hover:bg-[#0B7D72]"
                >
                  {editingRoleId ? 'Guardar Permisos' : 'Crear Rol'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
