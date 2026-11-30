import {
  ArrowLeft,
  Car,
  CreditCard,
  LogOut,
  Package,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import karsysHeroImg from '../../assets/karsys-hero.jpg'
import { useClientSession } from '../context/use-client-session'

interface ClientPortalShellProps {
  eyebrow: string
  title: string
  subtitle: string
  children: ReactNode
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'KM'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

/**
 * Contenedor unificado del Portal del Cliente de Karsys:
 * cabecera editorial oscura, identidad del cliente y barra de pestañas flotante
 * para alternar en un clic entre Mis pedidos, Estado de cuenta y Mi perfil.
 */
export function ClientPortalShell({
  eyebrow,
  title,
  subtitle,
  children,
}: ClientPortalShellProps) {
  const { session, orders, creditOrders, savedVehicles, logout } =
    useClientSession()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/', { replace: true })
  }

  const navItems = [
    {
      to: '/mi-perfil',
      label: 'Mi perfil',
      count: savedVehicles.length,
      icon: Car,
    },
    {
      to: '/mis-pedidos',
      label: 'Mis pedidos',
      count: orders.length,
      icon: Package,
    },
    {
      to: '/estado-de-cuenta',
      label: 'Estado de cuenta',
      count: creditOrders.length,
      icon: CreditCard,
    },
  ] as const

  return (
    <div className="w-full bg-brand-white text-brand-black">
      {/* Cabecera editorial oscura en armonía con Catálogo y Carrito */}
      <section className="relative w-full overflow-hidden bg-brand-black text-brand-white">
        <img
          src={karsysHeroImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-30"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(105deg, rgb(var(--brand-black-rgb) / 0.95) 0%, rgb(var(--brand-black-rgb) / 0.80) 58%, rgb(var(--brand-primary-rgb) / 0.65) 100%)',
          }}
        />

        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col justify-between gap-6 px-4 pb-16 pt-10 lg:flex-row lg:items-end lg:pb-20 lg:pt-12">
          <div className="max-w-2xl space-y-3">
            {session ? (
              <div className="inline-flex items-center gap-2.5 rounded-full border border-brand-white/20 bg-brand-white/10 py-1 pl-1.5 pr-3.5 backdrop-blur-sm">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-brand-white"
                  style={{
                    backgroundImage:
                      'linear-gradient(135deg, var(--brand-primary) 0%, var(--brand-secondary) 100%)',
                  }}
                >
                  {getInitials(session.fullName)}
                </span>
                <span className="text-xs font-bold text-brand-white">
                  {session.fullName}
                </span>
                <span className="hidden text-[11px] text-brand-silver sm:inline">
                  · {session.email}
                </span>
              </div>
            ) : (
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-secondary">
                {eyebrow}
              </span>
            )}

            <h1 className="text-3xl font-bold tracking-tight text-brand-white sm:text-4xl">
              {title}
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-brand-white/80">
              {subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/catalogo"
              className="inline-flex items-center gap-2 rounded-full border border-brand-white/25 bg-brand-white/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-brand-white backdrop-blur-sm transition-colors hover:border-brand-white hover:bg-brand-white hover:text-brand-black"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Ir al catálogo
            </Link>
            {session ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-2 rounded-full border border-brand-white/20 px-4 py-2 text-xs font-bold uppercase tracking-wider text-brand-white/85 transition-colors hover:border-brand-primary hover:bg-brand-primary hover:text-brand-white"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Salir
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Navegación flotante del portal superpuesta */}
      <div className="relative z-20 mx-auto -mt-8 w-full max-w-7xl px-4 pb-28 sm:pb-40">
        <nav
          aria-label="Secciones de mi cuenta"
          className="mb-8 flex flex-wrap items-center gap-2 rounded-2xl border border-brand-silver/30 bg-brand-white p-2 shadow-xl"
        >
          {navItems.map(({ to, label, count, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-all sm:flex-none ${
                  isActive
                    ? 'bg-brand-primary text-brand-white shadow-sm'
                    : 'text-brand-black/75 hover:bg-brand-silver/15 hover:text-brand-black'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold leading-none ${
                      isActive
                        ? 'bg-brand-white/20 text-brand-white'
                        : 'bg-brand-silver/20 text-brand-black/70'
                    }`}
                  >
                    {count}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {children}
      </div>
    </div>
  )
}
