import { ArrowRight, CheckCircle2, X } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useClientSession } from '../context/use-client-session'

/**
 * Región flotante en la esquina superior derecha para notificar en tiempo real
 * cuando se agrega un repuesto al carrito, con acceso en 1 clic a /carrito.
 */
export function CartToastRegion() {
  const { cartToasts, cartCount, dismissCartToast } = useClientSession()
  const { pathname } = useLocation()

  if (pathname === '/carrito' || cartToasts.length === 0) {
    return null
  }

  return (
    <div
      role="region"
      aria-label="Notificaciones del carrito"
      aria-live="polite"
      className="pointer-events-none fixed right-3 top-4 z-50 flex w-[calc(100vw-1.5rem)] max-w-[310px] flex-col gap-2 sm:right-5 sm:top-5"
    >
      {cartToasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="karsys-toast-in pointer-events-auto relative overflow-hidden rounded-xl border border-brand-white/15 bg-brand-black text-brand-white shadow-2xl"
        >
          <div className="flex items-start gap-2.5 p-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-secondary text-brand-white">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-secondary">
                  Agregado al carrito
                </span>
                <span className="rounded-full bg-brand-white/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-brand-white">
                  +{toast.quantityAdded}
                </span>
              </div>

              <p className="mt-0.5 truncate text-xs font-bold text-brand-white">
                {toast.partName}
              </p>
              <p className="text-[10px] text-brand-silver">{toast.partCode}</p>

              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <Link
                  to="/carrito"
                  onClick={() => dismissCartToast(toast.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-brand-primary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-white transition-colors hover:bg-brand-primary-hover"
                >
                  Ver carrito
                  <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
                </Link>
                <span className="text-[10px] text-brand-silver">
                  {cartCount} {cartCount === 1 ? 'artículo' : 'artículos'}
                </span>
              </div>
            </div>

            <button
              type="button"
              aria-label="Cerrar notificación"
              onClick={() => dismissCartToast(toast.id)}
              className="-mr-0.5 -mt-0.5 rounded-full p-1 text-brand-silver transition-colors hover:bg-brand-white/15 hover:text-brand-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="h-0.5 w-full bg-brand-white/10" aria-hidden="true">
            <div
              className="karsys-toast-progress h-full w-full"
              style={{
                backgroundImage:
                  'linear-gradient(90deg, var(--brand-secondary) 0%, var(--brand-primary) 100%)',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
