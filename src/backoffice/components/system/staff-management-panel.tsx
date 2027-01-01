import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  assignRole,
  createStaffUser,
  fetchPermissions,
  fetchRoles,
  fetchUsers,
  grantPermission,
  revokePermission,
  revokeRole,
  setUserActive,
  type BackendPermission,
  type BackendRole,
  type BackendUser,
} from '../../../common/api/domains/rbac-api'
import { toHomologatedAppError } from '../../../common/api/graphql-client'
import { HomologatedErrorAlert } from '../../../common/components/homologated-error-alert'
import type { AppError } from '../../../common/types/operational'
import { createPortal } from 'react-dom'
import { useBackofficeAuth } from '../backoffice-auth-store'
import {
  getFriendlyPermissionLabel,
  getModuleLabel,
  getPermissionSearchText,
} from './permission-labels'

type StatusFilter = 'TODOS' | 'ACTIVOS' | 'DESACTIVADOS'

const TOAST_DURATION_MS = 4500
const USERS_PAGE_SIZE = 20

export function StaffManagementPanel() {
  const { accessToken, user: currentUser } = useBackofficeAuth()
  const isReadOnlyAuditor = currentUser?.role === 'AUDITOR'

  const [users, setUsers] = useState<BackendUser[]>([])
  const [totalUsers, setTotalUsers] = useState(0)
  const [roles, setRoles] = useState<BackendRole[]>([])
  const [permissions, setPermissions] = useState<BackendPermission[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<AppError | null>(null)
  const [rbacWarning, setRbacWarning] = useState<AppError | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('TODOS')
  const [currentPage, setCurrentPage] = useState(1)

  // Toast verde con barra
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [toastClosing, setToastClosing] = useState(false)
  const toastTimerRef = useRef<number | null>(null)
  const toastExitRef = useRef<number | null>(null)

  // Modal: crear usuario
  const [createOpen, setCreateOpen] = useState(false)
  const [newFullName, setNewFullName] = useState('')
  const [newUsername, setNewUsername] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newRoleCodes, setNewRoleCodes] = useState<string[]>([])
  const [createError, setCreateError] = useState<AppError | null>(null)
  const [createFieldErrors, setCreateFieldErrors] = useState<
    Record<string, string>
  >({})
  const [creating, setCreating] = useState(false)

  // Modal: activar / desactivar usuario
  const [toggleTarget, setToggleTarget] = useState<BackendUser | null>(null)
  const [toggleReason, setToggleReason] = useState('')
  const [toggleError, setToggleError] = useState<AppError | null>(null)
  const [toggling, setToggling] = useState(false)

  // Modal: gestionar roles de un usuario
  const [rolesTarget, setRolesTarget] = useState<BackendUser | null>(null)
  const [roleChangeReason, setRoleChangeReason] = useState('')
  const [roleChangeError, setRoleChangeError] = useState<AppError | null>(null)
  const [updatingRoleCode, setUpdatingRoleCode] = useState<string | null>(null)

  // Modal: gestionar permisos de un rol
  const [permissionsTargetCode, setPermissionsTargetCode] = useState<
    string | null
  >(null)
  const [permissionSearch, setPermissionSearch] = useState('')
  const [expandedModules, setExpandedModules] = useState<string[]>([])
  const [permChangeError, setPermChangeError] = useState<AppError | null>(null)
  const [updatingPermCode, setUpdatingPermCode] = useState<string | null>(null)

  const clearToastTimers = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
      toastTimerRef.current = null
    }
    if (toastExitRef.current !== null) {
      window.clearTimeout(toastExitRef.current)
      toastExitRef.current = null
    }
  }, [])

  const dismissToast = useCallback(() => {
    clearToastTimers()
    setToastClosing(true)
    toastExitRef.current = window.setTimeout(() => {
      setToastMessage(null)
      setToastClosing(false)
    }, 300)
  }, [clearToastTimers])

  const showToast = useCallback(
    (message: string) => {
      clearToastTimers()
      setToastClosing(false)
      setToastMessage(message)
      toastTimerRef.current = window.setTimeout(() => {
        dismissToast()
      }, TOAST_DURATION_MS)
    },
    [clearToastTimers, dismissToast],
  )

  useEffect(() => {
    return () => clearToastTimers()
  }, [clearToastTimers])

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) {
        setLoading(false)
        setUsers([])
        setTotalUsers(0)
        setRoles([])
        setPermissions([])
        setLoadError({
          code: 'AUTH-401',
          title: 'Sesión no disponible',
          message:
            'Inicia sesión con una cuenta autorizada para consultar usuarios, roles y permisos.',
          severity: 'warning',
        })
        return
      }

      setLoading(true)
      setLoadError(null)
      setRbacWarning(null)

      try {
        const rbacPromise = Promise.all([
          fetchRoles({ accessToken, signal }),
          fetchPermissions({ accessToken, signal }),
        ])

        const firstPage = await fetchUsers({
          skip: 0,
          take: 500,
          accessToken,
          signal,
        })
        let allUsers = firstPage.users
        while (allUsers.length < firstPage.total) {
          const nextPage = await fetchUsers({
            skip: allUsers.length,
            take: 500,
            accessToken,
            signal,
          })
          if (nextPage.users.length === 0) break
          allUsers = [...allUsers, ...nextPage.users]
        }
        if (signal?.aborted) return
        setUsers(allUsers)
        setTotalUsers(firstPage.total)

        try {
          const [rolesResult, permsResult] = await rbacPromise
          if (signal?.aborted) return
          setRoles(rolesResult)
          setPermissions(permsResult)
        } catch (rbacErr) {
          if (signal?.aborted) return
          setRoles([])
          setPermissions([])
          setRbacWarning(
            toHomologatedAppError(
              rbacErr,
              'Tu sesión no tiene permisos para administrar roles y permisos.',
            ),
          )
        }
      } catch (err) {
        if (signal?.aborted) return
        setUsers([])
        setTotalUsers(0)
        setLoadError(
          toHomologatedAppError(
            err,
            'No se pudo cargar la lista de personal desde el servidor.',
          ),
        )
      } finally {
        if (!signal?.aborted) {
          setLoading(false)
        }
      }
    },
    [accessToken],
  )

  useEffect(() => {
    const controller = new AbortController()
    void loadData(controller.signal)
    return () => controller.abort()
  }, [loadData])

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter((u) => {
      if (statusFilter === 'ACTIVOS' && !u.isActive) return false
      if (statusFilter === 'DESACTIVADOS' && u.isActive) return false
      if (!q) return true
      const roleNames = u.userRolesAsUser
        .map((ur) => `${ur.role.name} ${ur.role.code}`)
        .join(' ')
        .toLowerCase()
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        roleNames.includes(q)
      )
    })
  }, [users, search, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / USERS_PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * USERS_PAGE_SIZE
    return filteredUsers.slice(start, start + USERS_PAGE_SIZE)
  }, [filteredUsers, safePage])
  const pageStartIdx =
    filteredUsers.length === 0 ? 0 : (safePage - 1) * USERS_PAGE_SIZE + 1
  const pageEndIdx = Math.min(safePage * USERS_PAGE_SIZE, filteredUsers.length)

  const filteredPermissionsByModule = useMemo(() => {
    const query = permissionSearch.trim().toLowerCase()
    const map = new Map<string, BackendPermission[]>()
    for (const perm of permissions) {
      if (
        query &&
        !getPermissionSearchText(perm.code, perm.module, perm.description).includes(
          query,
        )
      ) {
        continue
      }
      const list = map.get(perm.module) ?? []
      list.push(perm)
      map.set(perm.module, list)
    }
    return Array.from(map.entries()).sort(([a], [b]) =>
      getModuleLabel(a).localeCompare(getModuleLabel(b), 'es'),
    )
  }, [permissions, permissionSearch])

  const activeRoleCodes = useMemo(
    () => roles.filter((r) => r.isActive),
    [roles],
  )

  const selectedRoleForPermissions = useMemo(
    () => roles.find((r) => r.code === permissionsTargetCode) ?? null,
    [roles, permissionsTargetCode],
  )

  const openCreateModal = () => {
    setNewFullName('')
    setNewUsername('')
    setNewEmail('')
    setNewRoleCodes(activeRoleCodes.length > 0 ? [activeRoleCodes[0].code] : [])
    setCreateError(null)
    setCreateFieldErrors({})
    setCreateOpen(true)
  }

  const clearCreateFieldError = (field: string) => {
    setCreateFieldErrors((prev) => {
      if (!(field in prev)) {
        return prev
      }
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const toggleNewRoleCode = (code: string) => {
    clearCreateFieldError('roleCodes')
    setNewRoleCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    )
  }

  const handleCreateUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!accessToken) return

    const fullName = newFullName.trim()
    const username = newUsername.trim().toLowerCase()
    const email = newEmail.trim().toLowerCase()
    const nextErrors: Record<string, string> = {}

    if (!fullName) {
      nextErrors.fullName = 'Este campo es obligatorio.'
    }
    if (!username) {
      nextErrors.username = 'Este campo es obligatorio.'
    }
    if (!email) {
      nextErrors.email = 'Este campo es obligatorio.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      nextErrors.email =
        'Ingresa un correo electrónico válido (ej. nombre@correo.com).'
    }
    if (newRoleCodes.length === 0) {
      nextErrors.roleCodes =
        'Selecciona al menos un rol activo para la nueva cuenta.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setCreateFieldErrors(nextErrors)
      setCreateError(null)
      return
    }

    setCreating(true)
    setCreateError(null)
    setCreateFieldErrors({})
    try {
      const result = await createStaffUser({
        input: {
          fullName,
          username,
          email,
          roleCodes: newRoleCodes,
        },
        accessToken,
      })
      setCreateOpen(false)
      showToast(
        result.invitationSent
          ? `Cuenta creada para ${result.user.fullName}. Se envió el enlace de invitación por correo.`
          : `Cuenta creada para ${result.user.fullName}. No se pudo enviar el correo de invitación; puede usar recuperación de contraseña.`,
      )
      await loadData()
    } catch (err) {
      setCreateError(
        toHomologatedAppError(
          err,
          'No se pudo crear la cuenta del empleado.',
        ),
      )
    } finally {
      setCreating(false)
    }
  }

  const openToggleModal = (target: BackendUser) => {
    setToggleTarget(target)
    setToggleReason('')
    setToggleError(null)
  }

  const handleConfirmToggleActive = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    if (!accessToken || !toggleTarget) return

    const willActivate = !toggleTarget.isActive
    const reason = toggleReason.trim()
    if (!willActivate && !reason) {
      setToggleError({
        code: 'VAL-001',
        title: 'Motivo obligatorio',
        message:
          'Indica el motivo de desactivación para dejarlo registrado en la auditoría.',
        severity: 'warning',
      })
      return
    }

    setToggling(true)
    setToggleError(null)
    try {
      await setUserActive({
        input: {
          publicId: toggleTarget.publicId,
          active: willActivate,
          reason: reason || undefined,
        },
        accessToken,
      })
      const name = toggleTarget.fullName
      setToggleTarget(null)
      showToast(
        willActivate
          ? `La cuenta de ${name} fue activada correctamente.`
          : `La cuenta de ${name} fue desactivada y sus sesiones fueron cerradas.`,
      )
      await loadData()
    } catch (err) {
      setToggleError(
        toHomologatedAppError(
          err,
          'No se pudo actualizar el estado de la cuenta.',
        ),
      )
    } finally {
      setToggling(false)
    }
  }

  const openRolesModal = (target: BackendUser) => {
    setRolesTarget(target)
    setRoleChangeReason('')
    setRoleChangeError(null)
  }

  const handleToggleUserRole = async (roleCode: string, hasRole: boolean) => {
    if (!accessToken || !rolesTarget) return
    setUpdatingRoleCode(roleCode)
    setRoleChangeError(null)

    try {
      if (hasRole) {
        await revokeRole({
          userId: rolesTarget.id,
          roleCode,
          reason: roleChangeReason,
          accessToken,
        })
        setRolesTarget((prev) =>
          prev
            ? {
                ...prev,
                userRolesAsUser: prev.userRolesAsUser.filter(
                  (ur) => ur.role.code !== roleCode,
                ),
              }
            : null,
        )
        showToast(`Rol retirado de ${rolesTarget.fullName}.`)
      } else {
        const created = await assignRole({
          userId: rolesTarget.id,
          roleCode,
          reason: roleChangeReason,
          accessToken,
        })
        setRolesTarget((prev) =>
          prev
            ? {
                ...prev,
                userRolesAsUser: [...prev.userRolesAsUser, created],
              }
            : null,
        )
        showToast(`Rol asignado a ${rolesTarget.fullName}.`)
      }
      await loadData()
    } catch (err) {
      setRoleChangeError(
        toHomologatedAppError(
          err,
          'No se pudo actualizar el rol del usuario.',
        ),
      )
    } finally {
      setUpdatingRoleCode(null)
    }
  }

  const openPermissionsModal = (role: BackendRole) => {
    setPermissionsTargetCode(role.code)
    setPermissionSearch('')
    setExpandedModules([])
    setPermChangeError(null)
  }

  const toggleModuleExpanded = (moduleKey: string) => {
    setExpandedModules((prev) =>
      prev.includes(moduleKey)
        ? prev.filter((item) => item !== moduleKey)
        : [...prev, moduleKey],
    )
  }

  const handleToggleRolePermission = async (
    roleCode: string,
    permissionCode: string,
    hasPermission: boolean,
  ) => {
    if (!accessToken) return
    setUpdatingPermCode(permissionCode)
    setPermChangeError(null)

    try {
      if (hasPermission) {
        await revokePermission({
          roleCode,
          permissionCode,
          accessToken,
        })
        setRoles((prev) =>
          prev.map((role) =>
            role.code === roleCode
              ? {
                  ...role,
                  rolePermissions: role.rolePermissions.filter(
                    (rp) => rp.permission.code !== permissionCode,
                  ),
                }
              : role,
          ),
        )
        showToast('Permiso retirado correctamente.')
      } else {
        const created = await grantPermission({
          roleCode,
          permissionCode,
          accessToken,
        })
        setRoles((prev) =>
          prev.map((role) =>
            role.code === roleCode
              ? {
                  ...role,
                  rolePermissions: [...role.rolePermissions, created],
                }
              : role,
          ),
        )
        showToast('Permiso otorgado correctamente.')
      }
    } catch (err) {
      setPermChangeError(
        toHomologatedAppError(
          err,
          'No se pudo actualizar el permiso del rol.',
        ),
      )
    } finally {
      setUpdatingPermCode(null)
    }
  }

  return (
    <div className="space-y-5 bg-slate-50">
      {loadError && (
        <HomologatedErrorAlert
          error={loadError}
          onAction={() => void loadData()}
          onDismiss={() => setLoadError(null)}
        />
      )}

      {rbacWarning && !loadError && (
        <HomologatedErrorAlert
          error={rbacWarning}
          onDismiss={() => setRbacWarning(null)}
        />
      )}

      {/* Bloque: Roles y Permisos */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#7A1622]" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Roles y Permisos del Sistema
              </h2>
              <p className="text-xs text-slate-500">
                Cada cambio de permisos aplica desde la siguiente solicitud del
                usuario y queda auditado.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#7A1622]" />
            Cargando roles desde el servidor...
          </div>
        ) : roles.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
            No hay roles disponibles para mostrar con tu sesión actual.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {roles.map((role) => (
              <div
                key={role.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      {role.name}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        role.isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {role.isActive ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {role.description || 'Sin descripción registrada.'}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="text-xs font-medium text-slate-500">
                    {role.rolePermissions.length}{' '}
                    {role.rolePermissions.length === 1 ? 'permiso' : 'permisos'}
                  </span>
                  {!isReadOnlyAuditor && (
                    <button
                      type="button"
                      onClick={() => openPermissionsModal(role)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#7A1622]/25 bg-white px-2.5 py-1 text-xs font-semibold text-[#7A1622] transition-colors hover:bg-[#7A1622] hover:text-white"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      Permisos
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bloque: Usuarios Internos */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#7A1622]" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Cuentas de Personal ({totalUsers})
              </h2>
              <p className="text-xs text-slate-500">
                Administra altas, roles asignados y activación de cuentas del
                negocio.
              </p>
            </div>
          </div>

          {!isReadOnlyAuditor && (
            <button
              type="button"
              onClick={openCreateModal}
              disabled={loading || activeRoleCodes.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              Nuevo usuario
            </button>
          )}
        </div>

        {/* Filtros */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1) }}
              placeholder="Buscar por nombre, usuario, correo o rol..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none transition-colors focus:border-[#7A1622] focus:bg-white"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            {(
              [
                { id: 'TODOS', label: 'Todos' },
                { id: 'ACTIVOS', label: 'Activos' },
                { id: 'DESACTIVADOS', label: 'Desactivados' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => { setStatusFilter(opt.id); setCurrentPage(1) }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === opt.id
                    ? 'bg-white text-[#7A1622] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#7A1622]" />
            Cargando usuarios desde el servidor...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-12 text-center">
            <Users className="h-7 w-7 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">
              No se encontraron usuarios
            </p>
            <p className="text-xs text-slate-500">
              {users.length === 0
                ? 'Aún no hay cuentas registradas o tu sesión no tiene acceso a este listado.'
                : 'Prueba ajustando el texto de búsqueda o el filtro de estado.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 pr-4">Usuario</th>
                  <th className="py-2.5 pr-4">Correo</th>
                  <th className="py-2.5 pr-4">Roles</th>
                  <th className="py-2.5 pr-4">Estado</th>
                  {!isReadOnlyAuditor && (
                    <th className="py-2.5 text-right">Acciones</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedUsers.map((u) => {
                  const isSelf =
                    currentUser?.email.toLowerCase() === u.email.toLowerCase()
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">
                          {u.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          @{u.username}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-slate-600">{u.email}</td>
                      <td className="py-3 pr-4">
                        {u.userRolesAsUser.length === 0 ? (
                          <span className="text-slate-400">Sin rol</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {u.userRolesAsUser.map((ur) => (
                              <span
                                key={ur.id}
                                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                              >
                                {ur.role.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            u.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {u.isActive ? 'Activo' : 'Desactivado'}
                        </span>
                      </td>
                      {!isReadOnlyAuditor && (
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {roles.length > 0 && (
                              <button
                                type="button"
                                onClick={() => openRolesModal(u)}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#7A1622]/40 hover:text-[#7A1622]"
                              >
                                Roles
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isSelf && u.isActive}
                              title={
                                isSelf && u.isActive
                                  ? 'No puedes desactivar tu propia cuenta.'
                                  : undefined
                              }
                              onClick={() => openToggleModal(u)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                u.isActive
                                  ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                  : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              {u.isActive ? (
                                <>
                                  <UserX className="h-3.5 w-3.5" />
                                  Desactivar
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3.5 w-3.5" />
                                  Activar
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredUsers.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Mostrando{' '}
              <strong className="text-slate-900">
                {pageStartIdx}–{pageEndIdx}
              </strong>{' '}
              de{' '}
              <strong className="text-slate-900">{filteredUsers.length}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(safePage - 1)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Anterior
              </button>
              <span className="font-mono text-[11px] text-slate-500">
                {safePage}/{totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(safePage + 1)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Modal: Crear usuario */}
      {createOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <form
            noValidate
            onSubmit={handleCreateUser}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Crear cuenta de personal
                </h3>
                <p className="text-xs text-slate-500">
                  La cuenta quedará activa y el empleado recibirá un enlace para
                  definir su contraseña.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCreateOpen(false)
                  setCreateFieldErrors({})
                  setCreateError(null)
                }}
                aria-label="Cerrar"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {createError && (
              <HomologatedErrorAlert
                error={createError}
                onDismiss={() => setCreateError(null)}
              />
            )}

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-700">
                  Nombre completo
                </span>
                <input
                  type="text"
                  required
                  value={newFullName}
                  aria-invalid={Boolean(createFieldErrors.fullName)}
                  onChange={(e) => {
                    setNewFullName(e.target.value)
                    clearCreateFieldError('fullName')
                  }}
                  placeholder="Ej. María González"
                  className={`w-full rounded-lg border px-3 py-2 text-slate-900 outline-none ${
                    createFieldErrors.fullName
                      ? 'border-[#6B0F1A] ring-1 ring-[#6B0F1A]/20'
                      : 'border-slate-200 focus:border-[#7A1622]'
                  }`}
                />
                {createFieldErrors.fullName && (
                  <p className="text-[11px] font-medium text-[#6B0F1A]">
                    {createFieldErrors.fullName}
                  </p>
                )}
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-700">
                  Nombre de usuario
                </span>
                <input
                  type="text"
                  required
                  value={newUsername}
                  aria-invalid={Boolean(createFieldErrors.username)}
                  onChange={(e) => {
                    setNewUsername(e.target.value)
                    clearCreateFieldError('username')
                  }}
                  placeholder="maria.gonzalez"
                  className={`w-full rounded-lg border px-3 py-2 text-slate-900 outline-none ${
                    createFieldErrors.username
                      ? 'border-[#6B0F1A] ring-1 ring-[#6B0F1A]/20'
                      : 'border-slate-200 focus:border-[#7A1622]'
                  }`}
                />
                {createFieldErrors.username && (
                  <p className="text-[11px] font-medium text-[#6B0F1A]">
                    {createFieldErrors.username}
                  </p>
                )}
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-slate-700">
                  Correo electrónico
                </span>
                <input
                  type="email"
                  required
                  value={newEmail}
                  aria-invalid={Boolean(createFieldErrors.email)}
                  onChange={(e) => {
                    setNewEmail(e.target.value)
                    clearCreateFieldError('email')
                  }}
                  placeholder="maria@karsys.com"
                  className={`w-full rounded-lg border px-3 py-2 text-slate-900 outline-none ${
                    createFieldErrors.email
                      ? 'border-[#6B0F1A] ring-1 ring-[#6B0F1A]/20'
                      : 'border-slate-200 focus:border-[#7A1622]'
                  }`}
                />
                {createFieldErrors.email && (
                  <p className="text-[11px] font-medium text-[#6B0F1A]">
                    {createFieldErrors.email}
                  </p>
                )}
              </label>
            </div>

            <div className="space-y-2 text-xs">
              <span className="font-semibold text-slate-700">
                Roles asignados
              </span>
              <div
                className={`grid max-h-40 grid-cols-1 gap-2 overflow-y-auto rounded-lg border bg-slate-50 p-3 sm:grid-cols-2 ${
                  createFieldErrors.roleCodes
                    ? 'border-[#6B0F1A] ring-1 ring-[#6B0F1A]/20'
                    : 'border-slate-200'
                }`}
              >
                {activeRoleCodes.map((role) => (
                  <label
                    key={role.id}
                    className="flex cursor-pointer items-center gap-2 text-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={newRoleCodes.includes(role.code)}
                      onChange={() => toggleNewRoleCode(role.code)}
                      className="rounded border-slate-300 text-[#7A1622] focus:ring-[#7A1622]"
                    />
                    <span>{role.name}</span>
                  </label>
                ))}
              </div>
              {createFieldErrors.roleCodes && (
                <p className="text-[11px] font-medium text-[#6B0F1A]">
                  {createFieldErrors.roleCodes}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B] disabled:opacity-60"
              >
                {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Crear cuenta
              </button>
            </div>
          </form>
        </div>,
        document.body,
      )}

      {/* Modal: Activar / Desactivar usuario */}
      {toggleTarget && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleConfirmToggleActive}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {toggleTarget.isActive
                    ? 'Desactivar cuenta'
                    : 'Activar cuenta'}
                </h3>
                <p className="text-xs text-slate-500">
                  {toggleTarget.isActive
                    ? `Al desactivar a ${toggleTarget.fullName} se cerrarán sus sesiones abiertas de inmediato.`
                    : `Se restaurará el acceso de ${toggleTarget.fullName}.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setToggleTarget(null)}
                aria-label="Cerrar"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {toggleError && (
              <HomologatedErrorAlert
                error={toggleError}
                onDismiss={() => setToggleError(null)}
              />
            )}

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                Motivo {toggleTarget.isActive ? '(obligatorio)' : '(opcional)'}
              </span>
              <textarea
                rows={3}
                value={toggleReason}
                onChange={(e) => setToggleReason(e.target.value)}
                required={toggleTarget.isActive}
                placeholder={
                  toggleTarget.isActive
                    ? 'Ej. Fin de relación laboral'
                    : 'Ej. Reingreso al equipo'
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:border-[#7A1622]"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setToggleTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={toggling}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                  toggleTarget.isActive
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                {toggling && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {toggleTarget.isActive ? 'Desactivar' : 'Activar'}
              </button>
            </div>
          </form>
        </div>,
        document.body,
      )}

      {/* Modal: Asignar / Quitar roles a usuario */}
      {rolesTarget && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Roles de {rolesTarget.fullName}
                </h3>
                <p className="text-xs text-slate-500">
                  Cada cambio se guarda inmediatamente y queda en la auditoría.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRolesTarget(null)}
                aria-label="Cerrar"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {roleChangeError && (
              <HomologatedErrorAlert
                error={roleChangeError}
                onDismiss={() => setRoleChangeError(null)}
              />
            )}

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                Motivo del cambio (opcional)
              </span>
              <input
                type="text"
                value={roleChangeReason}
                onChange={(e) => setRoleChangeReason(e.target.value)}
                placeholder="Ej. Cambio de puesto a caja"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:border-[#7A1622]"
              />
            </label>

            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {roles.map((role) => {
                const hasRole = rolesTarget.userRolesAsUser.some(
                  (ur) => ur.role.code === role.code,
                )
                const busy = updatingRoleCode === role.code
                return (
                  <div
                    key={role.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {role.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {role.description || 'Sin descripción.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy || (!role.isActive && !hasRole)}
                      onClick={() => void handleToggleUserRole(role.code, hasRole)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                        hasRole
                          ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                          : 'bg-[#7A1622] text-white hover:bg-[#61111B]'
                      }`}
                    >
                      {busy && <Loader2 className="h-3 w-3 animate-spin" />}
                      {hasRole ? 'Quitar' : 'Asignar'}
                    </button>
                  </div>
                )
              })}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setRolesTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Listo
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* Modal: Gestionar permisos de un rol */}
      {selectedRoleForPermissions &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
            <div className="flex max-h-[85vh] w-full max-w-2xl flex-col space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Permisos de {selectedRoleForPermissions.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Los cambios se aplican de inmediato para los usuarios con
                    este rol.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPermissionsTargetCode(null)}
                  aria-label="Cerrar"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {permChangeError && (
                <HomologatedErrorAlert
                  error={permChangeError}
                  onDismiss={() => setPermChangeError(null)}
                />
              )}

              {/* Buscador de permisos */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={permissionSearch}
                  onChange={(e) => setPermissionSearch(e.target.value)}
                  placeholder="Buscar permiso o módulo..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none transition-colors focus:border-[#7A1622] focus:bg-white"
                />
              </div>

              {/* Acordeón de módulos */}
              <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                {filteredPermissionsByModule.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    {permissions.length === 0
                      ? 'No hay permisos registrados en el servidor.'
                      : 'No se encontraron permisos que coincidan con tu búsqueda.'}
                  </p>
                ) : (
                  filteredPermissionsByModule.map(
                    ([moduleName, modulePerms]) => {
                      const isSearching = permissionSearch.trim().length > 0
                      const isExpanded =
                        isSearching || expandedModules.includes(moduleName)
                      const activeCount = modulePerms.filter((perm) =>
                        selectedRoleForPermissions.rolePermissions.some(
                          (rp) => rp.permission.code === perm.code,
                        ),
                      ).length

                      return (
                        <div
                          key={moduleName}
                          className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70"
                        >
                          <button
                            type="button"
                            onClick={() => toggleModuleExpanded(moduleName)}
                            aria-expanded={isExpanded}
                            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs transition-colors hover:bg-slate-100/80"
                          >
                            <span className="inline-flex items-center gap-2 font-bold text-slate-800">
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4 text-[#7A1622]" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-slate-400" />
                              )}
                              {getModuleLabel(moduleName)}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                activeCount > 0
                                  ? 'bg-[#7A1622]/10 text-[#7A1622]'
                                  : 'bg-slate-200/70 text-slate-600'
                              }`}
                            >
                              {activeCount} de {modulePerms.length} activos
                            </span>
                          </button>

                          {isExpanded && (
                            <div className="space-y-1.5 border-t border-slate-200 bg-white/60 p-3">
                              {modulePerms.map((perm) => {
                                const checked =
                                  selectedRoleForPermissions.rolePermissions.some(
                                    (rp) => rp.permission.code === perm.code,
                                  )
                                const busy = updatingPermCode === perm.code
                                const friendlyLabel =
                                  getFriendlyPermissionLabel(
                                    perm.code,
                                    perm.description,
                                  )
                                return (
                                  <label
                                    key={perm.id}
                                    className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-100 bg-white px-3 py-2 text-xs shadow-sm transition-colors hover:border-[#7A1622]/30"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        disabled={busy}
                                        onChange={() =>
                                          void handleToggleRolePermission(
                                            selectedRoleForPermissions.code,
                                            perm.code,
                                            checked,
                                          )
                                        }
                                        className="rounded border-slate-300 text-[#7A1622] focus:ring-[#7A1622]"
                                      />
                                      <span className="font-medium text-slate-800">
                                        {friendlyLabel}
                                      </span>
                                    </div>
                                    {busy && (
                                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#7A1622]" />
                                    )}
                                  </label>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    },
                  )
                )}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setPermissionsTargetCode(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Listo
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
      {/* Toast verde con barra de progreso */}
      {toastMessage && createPortal(
        <div
          key={toastMessage}
          role="status"
          className="fixed bottom-16 right-4 z-50 max-w-md overflow-hidden rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-semibold text-emerald-900 shadow-md"
          style={{
            animation: toastClosing
              ? 'karsys-toast-out 300ms ease-in forwards'
              : 'karsys-toast-in 320ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
          }}
        >
          <style>
            {
              '@keyframes karsys-toast-shrink { from { width: 100%; } to { width: 0%; } } @keyframes karsys-toast-in { from { transform: translateX(calc(100% + 1.5rem)); opacity: 0; } to { transform: translateX(0); opacity: 1; } } @keyframes karsys-toast-out { from { transform: translateX(0); opacity: 1; } to { transform: translateX(calc(100% + 1.5rem)); opacity: 0; } }'
            }
          </style>
          <div className="relative flex items-center gap-3 overflow-hidden px-4 py-3">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="flex-1">{toastMessage}</span>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Cerrar notificación"
              className="rounded p-0.5 text-emerald-700/70 hover:bg-emerald-100 hover:text-emerald-900"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <div
              className="absolute bottom-0 left-0 h-0.5 bg-emerald-500"
              style={{
                animation: `karsys-toast-shrink ${TOAST_DURATION_MS}ms linear forwards`,
              }}
            />
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}