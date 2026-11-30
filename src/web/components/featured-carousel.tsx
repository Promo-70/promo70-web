import { useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CURRENT_BCV_RATE } from '../../shared/data/mock-business'
import {
  convertUsdToVes,
  formatUsd,
  formatVes,
} from '../../shared/utils/formatters'

export interface FeaturedPromoItem {
  id: string
  badge: string
  title: string
  subtitle: string
  priceUsd: string | null
  imageSrc: string
  to: string
}

interface FeaturedCarouselProps {
  items: readonly FeaturedPromoItem[]
}

/**
 * Calcula el desplazamiento circular más corto entre un elemento y el índice activo
 * para lograr un carrusel infinito con foco central.
 */
function getCircularOffset(
  index: number,
  activeIndex: number,
  total: number,
): number {
  let diff = index - activeIndex
  if (diff > total / 2) {
    diff -= total
  }
  if (diff < -total / 2) {
    diff += total
  }
  return diff
}

/**
 * Carrusel circular con tarjeta central ampliada y laterales en segundo plano.
 * Al avanzar o retroceder, el elemento siguiente pasa suavemente al centro en ciclo continuo.
 */
export function FeaturedCarousel({ items }: FeaturedCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const total = items.length

  if (total === 0) {
    return null
  }

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + total) % total)
  }

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % total)
  }

  return (
    <div className="space-y-6">
      {/* Escenario circular ancho completo con 5 tarjetas grandes visibles */}
      <div className="relative mx-auto flex h-[340px] w-full items-center justify-center overflow-hidden px-4 sm:h-[410px]">
        {items.map((item, index) => {
          const offset = getCircularOffset(index, activeIndex, total)
          const isCenter = offset === 0
          const isInnerSide = Math.abs(offset) === 1
          const isOuterSide = Math.abs(offset) === 2
          const isVisible = isCenter || isInnerSide || isOuterSide

          const translateX =
            offset === 0
              ? '0%'
              : offset === -1
                ? '-60%'
                : offset === 1
                  ? '60%'
                  : offset === -2
                    ? '-108%'
                    : offset === 2
                      ? '108%'
                      : offset < 0
                        ? '-155%'
                        : '155%'

          const scale = isCenter
            ? 1
            : isInnerSide
              ? 0.84
              : isOuterSide
                ? 0.68
                : 0.56
          const opacity = isCenter
            ? 1
            : isInnerSide
              ? 0.82
              : isOuterSide
                ? 0.55
                : 0
          const zIndex = isCenter
            ? 40
            : isInnerSide
              ? 30
              : isOuterSide
                ? 20
                : 10

          const priceVes = item.priceUsd
            ? convertUsdToVes(item.priceUsd, CURRENT_BCV_RATE.rateVesPerUsd)
            : null

          const cardContent = (
            <>
              <img
                src={item.imageSrc}
                alt={item.title}
                className={`h-full w-full object-cover object-center brightness-110 contrast-[1.03] ${
                  isCenter
                    ? 'transition-all duration-500 group-hover:scale-105 group-hover:brightness-125'
                    : 'transition-transform duration-700'
                }`}
              />
              {/* Velo oscuro inferior suave para legibilidad sin apagar la pieza */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 bottom-0 h-3/5 ${
                  isCenter
                    ? 'transition-opacity duration-500 group-hover:opacity-75'
                    : ''
                }`}
                style={{
                  backgroundImage:
                    'linear-gradient(to top, rgb(var(--brand-black-rgb) / 0.84) 0%, rgb(var(--brand-black-rgb) / 0.34) 52%, transparent 100%)',
                }}
              />

              {/* Insignia superior: solo visible con foco en la tarjeta central */}
              <div
                className={`absolute left-5 top-5 z-10 transition-opacity duration-300 ${
                  isCenter ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <span className="inline-flex items-center rounded-md bg-brand-secondary px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-white shadow-sm">
                  {item.badge}
                </span>
              </div>

              {/* Contenido inferior: detalle completo en la central, título limpio en laterales */}
              <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3 p-5 sm:p-6">
                <div className="space-y-1">
                  <h3
                    className={`font-bold leading-snug text-brand-white transition-all duration-300 ${
                      isCenter ? 'text-lg sm:text-xl' : 'text-sm sm:text-base'
                    }`}
                  >
                    {item.title}
                  </h3>
                  {isCenter ? (
                    <>
                      <p className="text-xs leading-relaxed text-brand-white">
                        {item.subtitle}
                      </p>
                      {item.priceUsd && priceVes ? (
                        <p className="pt-1 text-xs font-bold text-brand-white">
                          Desde {formatUsd(item.priceUsd)}{' '}
                          <span className="font-normal text-brand-silver">
                            · {formatVes(priceVes)}
                          </span>
                        </p>
                      ) : null}
                    </>
                  ) : null}
                </div>

                {isCenter ? (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-white text-brand-black shadow-md transition-transform group-hover:translate-x-1">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                ) : null}
              </div>
            </>
          )

          const sharedStyle: React.CSSProperties = {
            transform: `translateX(${translateX}) scale(${scale})`,
            opacity,
            zIndex,
            transition:
              'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease',
            pointerEvents: isVisible ? 'auto' : 'none',
          }

          const sharedClass =
            'group absolute aspect-[16/11] w-[84%] max-w-[440px] overflow-hidden rounded-3xl border border-brand-white/25 bg-brand-black shadow-2xl sm:w-[60%] md:w-[44%] lg:w-[38%]'

          return isCenter ? (
            <Link
              key={item.id}
              to={item.to}
              style={sharedStyle}
              className={sharedClass}
            >
              {cardContent}
            </Link>
          ) : (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`Ver ${item.title}`}
              aria-hidden={!isVisible}
              tabIndex={isVisible ? 0 : -1}
              style={sharedStyle}
              className={`${sharedClass} cursor-pointer text-left`}
            >
              {cardContent}
            </button>
          )
        })}
      </div>

      {/* Controles circulares e indicadores */}
      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Destacado anterior"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-brand-white/40 bg-brand-white/10 text-brand-white transition-colors hover:bg-brand-white hover:text-brand-black"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2">
          {items.map((item, index) => {
            const active = index === activeIndex
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Ir a ${item.title}`}
                aria-current={active ? 'true' : undefined}
                className={`h-2 rounded-full transition-all duration-300 ${
                  active
                    ? 'w-7 bg-brand-white'
                    : 'w-2 bg-brand-silver hover:bg-brand-white'
                }`}
              />
            )
          })}
        </div>

        <button
          type="button"
          onClick={handleNext}
          aria-label="Siguiente destacado"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-brand-white/40 bg-brand-white/10 text-brand-white transition-colors hover:bg-brand-white hover:text-brand-black"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
