import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Boxes,
  ChevronDown,
  ChevronRight,
  HandCoins,
  LayoutGrid,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  Settings,
  ShieldAlert,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Truck,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { OperationalTopBar } from '../../common/components/operational-top-bar'
import {
  ALL_INTERNAL_ROLES,
  BACKOFFICE_ROUTES,
  ROLE_LABELS,
  SPRINT_1_VISIBLE_SCREENS,
  canAccessRoute,
} from '../data/navigation'
import type {
  BackofficeModuleGroup,
  BackofficeScreenCode,
  InternalRole,
} from '../types/auth'
import { ApiHealthBadge } from './api-health-badge'
import { useBackofficeAuth } from './backoffice-auth-store'
import { useBackofficeData } from './backoffice-data-store'

const SCREEN_ICONS: Record<BackofficeScreenCode, typeof LayoutGrid> = {
  'BO-01': LayoutGrid,
  'BO-02': BookOpen,
  'BO-03': ShoppingCart,
  'BO-04': Truck,
  'BO-05': Wallet,
  'BO-06': ReceiptText,
  'BO-07': HandCoins,
  'BO-08': Boxes,
  'BO-09': ArrowLeftRight,
  'BO-10': ShoppingBag,
  'BO-11': ShieldAlert,
  'BO-12': Settings,
}

const MODULE_GROUPS: ReadonlyArray<BackofficeModuleGroup> = [
  'Operación',
  'Ventas',
  'Finanzas',
  'Inventario y Compras',
  'Postventa y Sistema',
]

/**
 * Layout administrativo en tema claro con sidebar colapsable RBAC, encabezado único
 * con breadcrumb dinámico y panel flotante colapsable para pruebas QA.
 */
export function BackofficeLayout() {
  const {
    user,
    logout,
    switchRole,
    bcvRate,
    connectionStatus,
    toggleConnectionStatus,
    lastSyncedAt,
  } = useBackofficeAuth()
  const {
    lastSyncNotice,
    clearLastSyncNotice,
    offlinePosQueue,
    offlineConflicts,
    simulateOfflineStockClash,
    simulateOfflineRateChange,
  } = useBackofficeData()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef<HTMLDivElement>(null)
  const [devPanelOpen, setDevPanelOpen] = useState(false)
  const [qaUnlockedForUserId, setQaUnlockedForUserId] = useState<string | null>(
    null,
  )
  const canShowQaPanel =
    Boolean(user) &&
    (user?.role === 'ADMIN_SISTEMA' || qaUnlockedForUserId === user?.id)

  useEffect(() => {
    if (!userMenuOpen) {
      return
    }
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [userMenuOpen])
  const navigate = useNavigate()
  const location = useLocation()

  const authorizedRoutes = useMemo(() => {
    if (!user) {
      return []
    }
    return BACKOFFICE_ROUTES.filter(
      (route) =>
        SPRINT_1_VISIBLE_SCREENS.has(route.code) &&
        canAccessRoute(user.role, route.allowedRoles),
    )
  }, [user])

  const currentRoute = useMemo(() => {
    const normalizedPath = location.pathname.replace(/\/+$/, '') || '/admin'
    const exactMatch = BACKOFFICE_ROUTES.find(
      (route) => route.path === normalizedPath,
    )
    if (exactMatch) {
      return exactMatch
    }
    const prefixMatch = BACKOFFICE_ROUTES.filter(
      (route) =>
        route.path !== '/admin' && normalizedPath.startsWith(`${route.path}/`),
    ).sort((a, b) => b.path.length - a.path.length)[0]
    return prefixMatch ?? BACKOFFICE_ROUTES[0]
  }, [location.pathname])

  const subPageLabel = useMemo(() => {
    const normalizedPath = location.pathname.replace(/\/+$/, '') || '/admin'
    if (normalizedPath === '/admin/inventario/compras/nueva') {
      return 'Nueva Orden de Compra'
    }
    return null
  }, [location.pathname])

  const handleLogout = () => {
    logout()
    navigate('/admin/login')
  }

  return (
    <div className="flex min-h-screen w-full bg-slate-50 font-sans text-slate-800">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-400/30 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen shrink-0 flex-col bg-[#5A1019] text-white transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarCollapsed ? 'lg:w-[76px]' : 'w-56 xl:w-60'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div
          className={`flex h-16 shrink-0 items-center py-2 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!sidebarCollapsed && (
            <img
              src="/images/logo.png"
              alt="Logo Karsys Motriz"
              className="h-11 w-auto max-w-[175px] origin-left scale-110 object-contain object-center brightness-0 invert"
            />
          )}

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label={
                sidebarCollapsed
                  ? 'Expandir menú lateral'
                  : 'Contraer menú lateral'
              }
              title={
                sidebarCollapsed
                  ? 'Expandir menú lateral'
                  : 'Contraer menú lateral'
              }
              className="hidden rounded-lg p-1.5 text-white/75 transition-colors hover:bg-white/10 hover:text-white lg:inline-flex"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Cerrar menú lateral"
              className="rounded-lg p-1 text-white/75 hover:bg-white/10 hover:text-white lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <nav
          aria-label="Navegación administrativa"
          className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-3"
        >
          {MODULE_GROUPS.map((group) => {
            const items = authorizedRoutes.filter(
              (route) => route.group === group,
            )
            if (items.length === 0) {
              return null
            }

            return (
              <div key={group} className="space-y-1">
                {!sidebarCollapsed && (
                  <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                    {group}
                  </p>
                )}
                <ul className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = SCREEN_ICONS[item.code]
                    return (
                      <li key={item.code}>
                        <NavLink
                          to={item.path}
                          end={item.path === '/admin'}
                          title={sidebarCollapsed ? item.shortLabel : undefined}
                          onClick={() => setSidebarOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center rounded-r-lg border-l-4 py-2 text-xs transition-colors ${
                              sidebarCollapsed
                                ? 'justify-center px-2'
                                : 'gap-2.5 px-2.5'
                            } ${
                              isActive
                                ? 'border-[#14B8A6] bg-white/15 font-semibold text-white'
                                : 'border-transparent font-medium text-white/80 hover:bg-white/10 hover:text-white'
                            }`
                          }
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          {!sidebarCollapsed && (
                            <span className="truncate">{item.shortLabel}</span>
                          )}
                        </NavLink>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </nav>

        {user && (
          <div
            ref={userMenuRef}
            className={`relative shrink-0 border-t border-white/10 bg-[#4A0D14]/60 ${
              sidebarCollapsed ? 'px-2 py-3' : 'px-3 py-2.5'
            }`}
          >
            {userMenuOpen && (
              <div
                role="menu"
                aria-label="Menú de usuario"
                className={`absolute bottom-full z-50 mb-2 rounded-xl border border-slate-200 bg-white p-2 text-slate-800 shadow-lg ${
                  sidebarCollapsed ? 'left-2 w-56' : 'left-2 right-2'
                }`}
              >
                <div className="border-b border-slate-100 px-2.5 py-2">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {user.email}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {ROLE_LABELS[user.role]}
                  </p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false)
                    handleLogout()
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#7A1622] transition-colors hover:bg-[#7A1622]/5"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              title={`${user.email} · ${ROLE_LABELS[user.role]}`}
              className={`flex w-full items-center rounded-lg p-1.5 text-left transition-colors hover:bg-white/10 ${
                sidebarCollapsed ? 'justify-center' : 'justify-between gap-2'
              }`}
            >
              {sidebarCollapsed ? (
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-xs font-bold uppercase text-white">
                  {user.email.slice(0, 2)}
                </span>
              ) : (
                <>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-[11px] font-bold uppercase text-white">
                      {user.email.slice(0, 2)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">
                        {user.email}
                      </p>
                      <p className="truncate text-[11px] text-white/65">
                        {ROLE_LABELS[user.role]}
                      </p>
                    </div>
                  </div>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-white/65 transition-transform ${
                      userMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </>
              )}
            </button>
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <OperationalTopBar
          className="sticky top-0 z-20"
          bcvRate={bcvRate}
          connectionStatus={connectionStatus}
          lastSyncedAt={lastSyncedAt}
          leftSlot={
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Abrir menú lateral"
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <nav
                aria-label="Ruta actual"
                className="hidden items-center gap-1.5 text-sm md:flex"
              >
                <span className="font-medium text-slate-400">
                  {currentRoute.group}
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                {subPageLabel ? (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate(currentRoute.path)}
                      className="font-medium text-slate-500 transition-colors hover:text-slate-900"
                    >
                      {currentRoute.shortLabel}
                    </button>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    <span className="font-bold tracking-tight text-slate-900">
                      {subPageLabel}
                    </span>
                  </>
                ) : (
                  <span className="font-bold tracking-tight text-slate-900">
                    {currentRoute.shortLabel}
                  </span>
                )}
              </nav>
            </div>
          }
          rightSlot={
            <div className="flex items-center gap-2">
              <ApiHealthBadge
                connectionStatus={connectionStatus}
                lastSyncedAt={lastSyncedAt}
              />
              {offlineConflicts.length > 0 && (
                <Link
                  to={
                    offlineConflicts.some((c) => c.status === 'PENDING_REVIEW')
                      ? '/admin/ventas/pos'
                      : '/admin/finanzas/caja'
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100"
                >
                  <AlertTriangle className="h-3.5 w-3.5 text-[#7A1622]" />
                  <span>
                    {offlineConflicts.length} conflicto(s) por revisar
                  </span>
                </Link>
              )}
            </div>
          }
        />

        <main className="flex-1 px-4 py-4 sm:px-6 lg:px-8">
          <div className="w-full">
            {lastSyncNotice && (
              <div className="mb-4 flex items-center justify-between rounded-xl border border-[#0D9488]/30 bg-[#0D9488]/10 px-4 py-2.5 text-xs font-semibold text-[#0D9488]">
                <span>{lastSyncNotice}</span>
                <button
                  type="button"
                  onClick={clearLastSyncNotice}
                  aria-label="Cerrar aviso de sincronización"
                  className="rounded p-0.5 hover:bg-[#0D9488]/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            <Outlet />
          </div>
        </main>
      </div>

      {/* Panel flotante colapsable de desarrollo / pruebas RBAC y conectividad (solo ADMIN_SISTEMA) */}
      {canShowQaPanel && (
      <div className="fixed bottom-4 right-4 z-50">
        {devPanelOpen ? (
          <div className="w-64 space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Controles QA
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                  {currentRoute.code}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDevPanelOpen(false)}
                aria-label="Colapsar panel QA"
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>

            {user && (
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700">
                  Rol activo (RBAC)
                </span>
                <select
                  aria-label="Cambiar rol activo"
                  value={user.role}
                  onChange={(event) => {
                    if (user.role === 'ADMIN_SISTEMA') {
                      setQaUnlockedForUserId(user.id)
                    }
                    switchRole(event.target.value as InternalRole)
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#7A1622] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/15"
                >
                  {ALL_INTERNAL_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={toggleConnectionStatus}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#0D9488] hover:text-[#0D9488]"
            >
              <WifiOff className="h-3.5 w-3.5 text-[#0D9488]" />
              <span>
                {connectionStatus === 'ONLINE'
                  ? 'Simular Offline'
                  : 'Restaurar Conexión'}
              </span>
            </button>

            {(connectionStatus === 'OFFLINE' || offlinePosQueue.length > 0) && (
              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Simulación de Conflictos
                </p>
                <button
                  type="button"
                  onClick={simulateOfflineStockClash}
                  className="w-full rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-left text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Simular choque de stock (Reserva web)
                </button>
                <button
                  type="button"
                  onClick={() => simulateOfflineRateChange()}
                  className="w-full rounded-lg border border-[#0D9488]/30 bg-[#0D9488]/10 px-2.5 py-1.5 text-left text-[11px] font-semibold text-[#0D9488] hover:bg-[#0D9488]/20"
                >
                  Simular cambio de tasa BCV
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setDevPanelOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-md transition-colors hover:border-[#7A1622] hover:text-[#7A1622]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#0D9488]" />
            <span>QA · {currentRoute.code}</span>
          </button>
        )}
      </div>
      )}
    </div>
  )
}
