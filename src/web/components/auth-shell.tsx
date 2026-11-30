import type { ReactNode } from 'react'
import { CheckCircle2, ShieldCheck } from 'lucide-react'
import karsysHeroImg from '../../assets/karsys-hero.jpg'
import karsysLogo from '../../assets/karsys-logo.png'

interface AuthShellProps {
  eyebrow: string
  title: string
  subtitle: string
  children: ReactNode
}

const AUTH_BENEFITS = [
  'Guarda tus vehículos y filtra el catálogo en un clic',
  'Seguimiento en línea de pedidos, garantías y pagos',
  'Precios transparentes en USD y bolívares a tasa BCV',
] as const

/**
 * Contenedor editorial moderno de pantalla dividida para las vistas de autenticación
 * de Karsys, en armonía visual con la página de inicio.
 */
export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
}: AuthShellProps) {
  return (
    <div className="w-full bg-brand-white px-4 py-10 sm:py-16">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-brand-silver/35 bg-brand-white shadow-2xl lg:grid-cols-12">
        {/* Panel visual izquierdo estilo editorial automotriz */}
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-brand-black p-9 text-brand-white lg:col-span-5 lg:flex">
          <img
            src={karsysHeroImg}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(155deg, rgb(var(--brand-primary-rgb) / 0.88) 0%, rgb(var(--brand-black-rgb) / 0.88) 58%, rgb(var(--brand-secondary-rgb) / 0.55) 100%)',
            }}
          />

          <div className="relative z-10">
            <img
              src={karsysLogo}
              alt="Karsys"
              className="h-11 w-auto object-contain"
            />
          </div>

          <div className="relative z-10 space-y-6">
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-secondary">
                Portal de clientes Karsys
              </p>
              <h2 className="text-2xl font-bold leading-snug tracking-tight text-brand-white">
                Tu garaje digital y pedidos en un solo lugar.
              </h2>
            </div>

            <ul className="space-y-3">
              {AUTH_BENEFITS.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-xs leading-relaxed text-brand-white"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-secondary"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="relative z-10 text-[11px] text-brand-silver">
            Su aliado en repuestos y soluciones automotrices.
          </p>
        </aside>

        {/* Panel derecho: formulario limpio y moderno */}
        <div className="p-6 sm:p-10 lg:col-span-7 lg:p-12">
          <div className="mb-7 space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-brand-secondary">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {eyebrow}
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-brand-black sm:text-3xl">
              {title}
            </h1>
            <p className="text-sm leading-relaxed text-brand-black/70">
              {subtitle}
            </p>
          </div>

          {children}
        </div>
      </div>
    </div>
  )
}
