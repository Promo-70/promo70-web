import { useLayoutEffect, useState } from 'react'
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import {
  ArrowRight,
  Car,
  CreditCard,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Search,
  ShoppingCart,
  Sparkles,
  User,
  X,
} from 'lucide-react'
import karsysLogo from '../../assets/karsys-logo.png'
import {
  BUSINESS_CONTACT,
  buildWhatsAppUrl,
} from '../../shared/data/mock-business'
import { CartToastRegion } from '../components/cart-toast-region'
import { KaryFloatingButton } from '../components/kary-floating-button'
import { useClientSession } from '../context/use-client-session'

const CURRENT_YEAR = new Date().getFullYear()

interface NavItem {
  to: string
  label: string
  icon: typeof Search
}

const PUBLIC_NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Inicio', icon: Home },
  { to: '/catalogo', label: 'Catálogo', icon: Search },
  { to: '/asistente', label: 'Asistente IA', icon: Sparkles },
]

const CLIENT_NAV_ITEMS: NavItem[] = [
  { to: '/mi-perfil', label: 'Mi perfil', icon: Car },
  { to: '/mis-pedidos', label: 'Mis pedidos', icon: Package },
  { to: '/estado-de-cuenta', label: 'Estado de cuenta', icon: CreditCard },
]

/**
 * Contenedor principal responsive (desde 360px) de Karsys:
 * header minimalista estilo Porsche (Menú a la izquierda, KARSYS centrado,
 * iconos a la derecha) con degradado vinotinto hacia abajo sobre fondo blanco.
 */
export function WebLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { session, isAuthenticated, cartCount, logout } = useClientSession()
  const navigate = useNavigate()
  const location = useLocation()
  const isHome = location.pathname === '/'

  // Al cambiar de ruta o pulsar un enlace de navegación, regresa al inicio antes de pintar
  useLayoutEffect(() => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0)
    }
    if (typeof document !== 'undefined') {
      document.documentElement.scrollTop = 0
      if (document.body) {
        document.body.scrollTop = 0
      }
    }
  }, [location.pathname, location.search, location.key])

  const handleLogout = () => {
    logout()
    setDrawerOpen(false)
    navigate('/', { replace: true })
  }

  const drawerLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
      isActive
        ? 'bg-brand-primary text-brand-white'
        : 'text-brand-black hover:bg-brand-silver/15 hover:text-brand-primary'
    }`

  const whatsappHelpUrl = buildWhatsAppUrl(
    'Hola Karsys, necesito asesoría para ubicar un repuesto.',
  )

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden bg-brand-white text-brand-black">
      {/* Header minimalista estilo Porsche con degradado vinotinto hacia abajo */}
      <header
        className={`z-30 w-full text-brand-white transition-colors ${
          isHome
            ? 'absolute inset-x-0 top-0 bg-gradient-to-b from-brand-primary via-brand-primary/70 to-transparent pb-8 pt-2'
            : 'sticky top-0 bg-gradient-to-b from-brand-primary via-brand-primary to-brand-primary-hover shadow-sm'
        }`}
      >
        <div className="mx-auto grid w-full max-w-7xl grid-cols-3 items-center px-4 py-3.5 sm:px-6">
          {/* Izquierda: Menú */}
          <div className="flex items-center justify-start">
            <button
              type="button"
              aria-label={drawerOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-brand-white transition-colors hover:bg-brand-white/15"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
              <span className="hidden sm:inline">Menú</span>
            </button>
          </div>

          {/* Centro: Logo oficial Karsys */}
          <div className="flex items-center justify-center">
            <Link
              to="/"
              aria-label="Karsys — Inicio"
              className="inline-flex items-center transition-opacity hover:opacity-90"
            >
              <img
                src={karsysLogo}
                alt="Karsys"
                className="h-9 w-auto object-contain sm:h-11"
              />
            </Link>
          </div>

          {/* Derecha: Carrito y Cuenta */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-2">
            <Link
              to="/carrito"
              aria-label="Ver carrito de pedido"
              className="relative inline-flex items-center justify-center rounded-full p-2 text-brand-white transition-colors hover:bg-brand-white/15"
            >
              <ShoppingCart className="h-5 w-5" aria-hidden="true" />
              {cartCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-secondary px-1 text-[10px] font-bold text-brand-white">
                  {cartCount}
                </span>
              ) : null}
            </Link>

            <Link
              to={isAuthenticated ? '/mi-perfil' : '/iniciar-sesion'}
              aria-label={
                isAuthenticated && session
                  ? `Mi perfil (${session.fullName})`
                  : 'Iniciar sesión'
              }
              className="inline-flex items-center justify-center rounded-full p-2 text-brand-white transition-colors hover:bg-brand-white/15"
            >
              <User className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* Panel lateral deslizable (estilo Menú Porsche) */}
      {drawerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
          className="fixed inset-0 z-50 flex"
        >
          {/* Fondo oscuro translúcido */}
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-brand-black/60 backdrop-blur-sm"
          />

          {/* Contenido del menú lateral */}
          <aside className="relative z-10 flex h-full w-full max-w-xs flex-col justify-between bg-brand-white shadow-2xl">
            <div>
              <div className="flex items-center justify-between border-b border-brand-silver/25 bg-gradient-to-b from-brand-primary to-brand-primary-hover px-5 py-4 text-brand-white">
                <img
                  src={karsysLogo}
                  alt="Karsys"
                  className="h-8 w-auto object-contain"
                />
                <button
                  type="button"
                  aria-label="Cerrar menú"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-full p-1.5 text-brand-white transition-colors hover:bg-brand-white/15"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <nav aria-label="Navegación principal" className="space-y-1 p-4">
                <p className="px-4 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.16em] text-brand-silver">
                  Explorar
                </p>
                {PUBLIC_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === '/'}
                    className={drawerLinkClass}
                    onClick={() => setDrawerOpen(false)}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {label}
                  </NavLink>
                ))}

                {isAuthenticated ? (
                  <>
                    <p className="px-4 pb-1 pt-4 text-[11px] font-bold uppercase tracking-[0.16em] text-brand-secondary">
                      Mi portal
                    </p>
                    {CLIENT_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                      <NavLink
                        key={to}
                        to={to}
                        className={drawerLinkClass}
                        onClick={() => setDrawerOpen(false)}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {label}
                      </NavLink>
                    ))}
                  </>
                ) : null}
              </nav>
            </div>

            <div className="px-5 pb-6 pt-3">
              {isAuthenticated && session ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-primary/10 text-brand-primary">
                      <User className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-secondary">
                        Sesión activa
                      </p>
                      <p className="truncate text-sm font-bold text-brand-black">
                        {session.fullName}
                      </p>
                    </div>
                  </div>
                  <div className="px-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex w-full -skew-x-12 items-center justify-center rounded-md bg-brand-black px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-colors hover:bg-brand-primary"
                    >
                      <span className="inline-flex skew-x-12 items-center gap-2">
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        Cerrar sesión
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="px-1">
                    <Link
                      to="/iniciar-sesion"
                      onClick={() => setDrawerOpen(false)}
                      className="group inline-flex w-full -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
                    >
                      <span className="inline-flex skew-x-12 items-center gap-1.5">
                        Iniciar sesión
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </Link>
                  </div>
                  <p className="text-center text-xs text-brand-black/70">
                    ¿Nuevo en Karsys?{' '}
                    <Link
                      to="/crear-cuenta"
                      onClick={() => setDrawerOpen(false)}
                      className="font-bold text-brand-primary transition-colors hover:text-brand-secondary hover:underline"
                    >
                      Crear cuenta
                    </Link>
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      ) : null}

      {/* Contenido principal sobre fondo blanco */}
      <main className="w-full flex-1 bg-brand-white">
        <Outlet />
      </main>

      {/* Pie de página Vinotinto sólido, limpio y espacioso */}
      <footer className="mt-auto w-full bg-brand-primary text-brand-white">
        <div className="w-full">
          <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-10 px-4 pb-14 pt-20 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-3">
              <Link to="/" aria-label="Karsys — Inicio" className="inline-flex">
                <img
                  src={karsysLogo}
                  alt="Karsys"
                  className="h-12 w-auto object-contain sm:h-14"
                />
              </Link>
              <p className="text-sm leading-relaxed text-brand-white/80">
                {BUSINESS_CONTACT.tagline}. Plataforma inteligente para la
                gestión de repuestos automotrices con compatibilidad verificada.
              </p>
            </div>

            <div className="space-y-1.5 text-sm">
              <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-brand-white">
                Atención al cliente
              </h2>
              <p className="text-brand-white/80">{BUSINESS_CONTACT.address}</p>
              <p className="text-brand-white/80">{BUSINESS_CONTACT.schedule}</p>
              <p className="text-brand-white/80">
                {BUSINESS_CONTACT.phoneDisplay} · {BUSINESS_CONTACT.email}
              </p>
            </div>

            <div className="space-y-2.5 text-sm">
              <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-brand-white">
                Canal complementario
              </h2>
              <p className="text-brand-white/80">
                ¿Necesitas asesoría directa o una cotización personalizada?
              </p>
              <a
                href={whatsappHelpUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-brand-secondary px-4 py-2 text-xs font-semibold text-brand-white shadow-sm transition-opacity hover:opacity-90"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Escribir por WhatsApp
              </a>
            </div>
          </div>

          <div className="px-4 pb-12 pt-4 text-center text-xs text-brand-white/80">
            © {CURRENT_YEAR} {BUSINESS_CONTACT.name}. Todos los derechos
            reservados.
          </div>
        </div>
      </footer>

      <CartToastRegion />
      <KaryFloatingButton />
    </div>
  )
}
