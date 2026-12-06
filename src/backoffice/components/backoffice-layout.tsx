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
  Sparkles,
  Truck,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { OperationalTopBar } from '../../common/components/operational-top-bar'
import {
  ALL_INTERNAL_ROLES,
  BACKOFFICE_ROUTES,
  ROLE_LABELS,
  canAccessRoute,
} from '../data/navigation'
import type {
  BackofficeModuleGroup,
  BackofficeScreenCode,
  InternalRole,
} from '../types/auth'
import { AiAssistantDrawer } from './ai-assistant-drawer'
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
    aiDrawerOpen,
    setAiDrawerOpen,
    offlinePosQueue,
    offlineConflicts,
    simulateOfflineStockClash,
    simulateOfflineRateChange,
  } = useBackofficeData()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [devPanelOpen, setDevPanelOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const authorizedRoutes = useMemo(() => {
    if (!user) {
      return []
    }
    return BACKOFFICE_ROUTES.filter((route) =>
      canAccessRoute(user.role, route.allowedRoles),
    )
  }, [user])

  const currentRoute = useMemo(() => {
    const normalizedPath = location.pathname.replace(/\/+$/, '') || '/admin'
    return (
      BACKOFFICE_ROUTES.find((route) => route.path === normalizedPath) ??
      BACKOFFICE_ROUTES[0]
    )
  }, [location.pathname])

  const handleLogout = () => {
    logout()
    navigate('/admin/login')
  }

  return (
    <div className="flex min-h-screen w-full bg-[#F8F9FA] font-sans text-slate-800">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-400/30 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex shrink-0 flex-col border-r border-slate-200 bg-white text-slate-700 transition-all duration-200 lg:static lg:translate-x-0 ${
          sidebarCollapsed ? 'lg:w-[76px]' : 'w-64'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div
          className={`flex h-16 shrink-0 items-center border-b border-slate-200 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!sidebarCollapsed && (
            <img
              src="/images/logo.png"
              alt="Logo Karsys Motriz"
              className="h-9 w-auto max-w-[160px] object-contain"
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
              className="hidden rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#7A1622] lg:inline-flex"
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
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <nav
          aria-label="Navegación administrativa"
          className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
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
                  <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                                ? 'border-[#7A1622] bg-[#7A1622]/10 font-semibold text-[#7A1622]'
                                : 'border-transparent font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900'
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

        {user && !sidebarCollapsed && (
          <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-3">
            <p className="truncate text-xs font-semibold text-slate-900">
              {user.email}
            </p>
            <p className="truncate text-[11px] text-slate-500">
              {ROLE_LABELS[user.role]}
            </p>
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
                <span className="font-bold tracking-tight text-slate-900">
                  {currentRoute.shortLabel}
                </span>
              </nav>
            </div>
          }
          rightSlot={
            <div className="flex items-center gap-2">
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
              <button
                type="button"
                onClick={() => setAiDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D9488]/35 bg-[#0D9488]/10 px-3 py-1.5 text-xs font-semibold text-[#0D9488] transition-colors hover:bg-[#0D9488] hover:text-white"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Asistente IA</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#7A1622] bg-white px-3 py-1.5 text-xs font-semibold text-[#7A1622] transition-colors hover:bg-[#7A1622]/5"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Salir</span>
              </button>
            </div>
          }
        />

        <main className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1600px]">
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

      {/* Panel flotante colapsable de desarrollo / pruebas RBAC y conectividad */}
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
                  onChange={(event) =>
                    switchRole(event.target.value as InternalRole)
                  }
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
      <AiAssistantDrawer
        open={aiDrawerOpen}
        onClose={() => setAiDrawerOpen(false)}
        currentModuleLabel={currentRoute.shortLabel}
        currentPath={location.pathname}
      />
    </div>
  )
}
