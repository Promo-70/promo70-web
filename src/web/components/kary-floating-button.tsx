import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { detectDarkSurfaceAtPoint } from '../../shared/utils/surface-contrast'
import { KaryAvatar } from './kary-avatar'

/**
 * Botón flotante circular fijo en la esquina inferior derecha para conversar
 * con Kary desde cualquier vista pública o del portal (se oculta dentro de /asistente).
 * Detecta la superficie detrás del botón para alternar suavemente entre fondo blanco
 * (sobre secciones oscuras) y degradado Vinotinto -> Negro (sobre secciones claras).
 */
export function KaryFloatingButton() {
  const { pathname } = useLocation()
  const [isOverDarkSurface, setIsOverDarkSurface] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const circleRef = useRef<HTMLSpanElement | null>(null)
  const rafIdRef = useRef<number>(0)
  const delayedTimerRef = useRef<number>(0)

  useEffect(() => {
    if (pathname === '/asistente') {
      return
    }

    const evaluateSurface = () => {
      const circleEl = circleRef.current
      if (!circleEl) {
        return
      }

      const rect = circleEl.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) {
        return
      }

      const nextIsDark = detectDarkSurfaceAtPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
        containerRef.current,
      )
      setIsOverDarkSurface(nextIsDark)
    }

    const scheduleEvaluate = () => {
      if (rafIdRef.current !== 0) {
        return
      }
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = 0
        evaluateSurface()
      })
    }

    const scheduleDelayedEvaluate = (delayMs: number) => {
      if (delayedTimerRef.current !== 0) {
        window.clearTimeout(delayedTimerRef.current)
      }
      delayedTimerRef.current = window.setTimeout(() => {
        delayedTimerRef.current = 0
        scheduleEvaluate()
      }, delayMs)
    }

    const handleTransitionEnd = (event: TransitionEvent) => {
      if (event.propertyName === 'background-color') {
        scheduleEvaluate()
      }
    }

    scheduleEvaluate()
    scheduleDelayedEvaluate(120)

    window.addEventListener('scroll', scheduleEvaluate, { passive: true })
    window.addEventListener('resize', scheduleEvaluate, { passive: true })
    document.addEventListener('transitionend', handleTransitionEnd, {
      passive: true,
    })

    let observer: MutationObserver | null = null
    if (typeof MutationObserver !== 'undefined' && document.body) {
      observer = new MutationObserver((mutations) => {
        const hasExternalMutation = mutations.some(
          (record) =>
            !(containerRef.current && containerRef.current.contains(record.target)),
        )
        if (!hasExternalMutation) {
          return
        }
        scheduleEvaluate()
        scheduleDelayedEvaluate(380)
      })
      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ['class'],
        subtree: true,
      })
    }

    return () => {
      window.removeEventListener('scroll', scheduleEvaluate)
      window.removeEventListener('resize', scheduleEvaluate)
      document.removeEventListener('transitionend', handleTransitionEnd)
      observer?.disconnect()
      if (rafIdRef.current !== 0) {
        window.cancelAnimationFrame(rafIdRef.current)
        rafIdRef.current = 0
      }
      if (delayedTimerRef.current !== 0) {
        window.clearTimeout(delayedTimerRef.current)
        delayedTimerRef.current = 0
      }
    }
  }, [pathname])

  if (pathname === '/asistente') {
    return null
  }

  return (
    <div
      ref={containerRef}
      className="fixed bottom-5 right-5 z-40 flex items-center gap-3 sm:bottom-6 sm:right-6"
    >
      <Link
        to="/asistente"
        aria-label="Hablar con Kary, asistente virtual de Karsys"
        className="group relative flex items-center"
      >
        <span
          className={`pointer-events-none mr-3 hidden translate-x-2 rounded-full px-3.5 py-1.5 text-xs font-bold opacity-0 shadow-xl transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 md:inline-flex ${
            isOverDarkSurface
              ? 'bg-brand-white text-brand-black'
              : 'bg-brand-black text-brand-white'
          }`}
        >
          Pregúntale a Kary
        </span>

        <span
          ref={circleRef}
          className={`kary-float relative flex h-16 w-16 items-center justify-center rounded-full p-1.5 transition-all duration-300 group-hover:scale-105 sm:h-[76px] sm:w-[76px] ${
            isOverDarkSurface
              ? 'shadow-[0_14px_34px_rgb(var(--brand-black-rgb)/0.55)]'
              : 'shadow-[0_14px_32px_rgb(var(--brand-primary-rgb)/0.38)]'
          }`}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 rounded-full transition-opacity duration-300 ${
              isOverDarkSurface ? 'opacity-0' : 'opacity-100'
            }`}
            style={{
              backgroundImage:
                'linear-gradient(135deg, var(--brand-primary) 0%, var(--brand-primary) 42%, var(--brand-black) 100%)',
            }}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 rounded-full bg-brand-white transition-opacity duration-300 ${
              isOverDarkSurface ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <KaryAvatar
            mood="happy"
            trackCursor
            useExactIds
            className="relative z-10 h-full w-full"
          />
          <span
            aria-hidden="true"
            className={`absolute right-1 top-1 z-20 h-3 w-3 animate-pulse rounded-full border-2 bg-brand-secondary transition-colors duration-300 ${
              isOverDarkSurface ? 'border-brand-white' : 'border-brand-primary'
            }`}
          />
        </span>
      </Link>
    </div>
  )
}
