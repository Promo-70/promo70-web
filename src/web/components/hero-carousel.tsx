import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from 'lucide-react'

export interface HeroSlide {
  id: string
  title: string
  subtitle: string
  imageSrc: string
  imageAlt: string
  /** Clip MP4/WebM opcional de repuestos en movimiento (con respaldo automático a imageSrc). */
  videoSrc?: string
  primaryCta: {
    label: string
    to: string
  }
  secondaryCta?: {
    label: string
    to: string
  }
}

interface HeroCarouselProps {
  slides: HeroSlide[]
  autoPlayMs?: number
}

/**
 * Carrusel Hero limpio con desplazamiento horizontal suave hacia la izquierda,
 * tono oscuro cinematográfico y soporte opcional para clips MP4/WebM.
 */
export function HeroCarousel({
  slides,
  autoPlayMs = 6500,
}: HeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({})
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({})

  useEffect(() => {
    if (isPaused || slides.length <= 1) return
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length)
    }, autoPlayMs)
    return () => window.clearInterval(timer)
  }, [isPaused, slides.length, autoPlayMs])

  useEffect(() => {
    slides.forEach((slide, index) => {
      const videoEl = videoRefs.current[slide.id]
      if (!videoEl) return

      if (index === activeIndex && !isPaused) {
        try {
          videoEl.currentTime = 0
        } catch {
          // Ignorar si los metadatos aún no están listos
        }
        const playPromise = videoEl.play()
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Ignorar bloqueo de autoplay en entornos de prueba
          })
        }
      } else {
        videoEl.pause()
      }
    })
  }, [activeIndex, isPaused, slides])

  if (slides.length === 0) return null

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length)
  }

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % slides.length)
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Destacados de Karsys"
      className="relative w-full overflow-hidden bg-brand-black"
    >
      {/* Pista horizontal con deslizamiento limpio hacia la izquierda */}
      <div
        className="flex w-full transition-transform duration-700 ease-out will-change-transform"
        style={{ transform: `translateX(-${activeIndex * 100}%)` }}
      >
        {slides.map((slide, index) => {
          const isActive = index === activeIndex
          const useVideo = Boolean(slide.videoSrc) && !failedVideos[slide.id]

          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className="relative min-h-[520px] w-full shrink-0 overflow-hidden sm:min-h-[600px] lg:min-h-[660px]"
            >
              {/* Fondo: video MP4/WebM si existe, o imagen fija limpia */}
              {useVideo && slide.videoSrc ? (
                <video
                  ref={(el) => {
                    videoRefs.current[slide.id] = el
                  }}
                  src={slide.videoSrc}
                  poster={slide.imageSrc}
                  autoPlay={isActive}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  onError={() =>
                    setFailedVideos((prev) => ({
                      ...prev,
                      [slide.id]: true,
                    }))
                  }
                  className="absolute inset-0 h-full w-full object-cover object-center brightness-[0.88] contrast-[1.04]"
                />
              ) : (
                <img
                  src={slide.imageSrc}
                  alt={slide.imageAlt}
                  className="absolute inset-0 h-full w-full object-cover object-center brightness-[0.88] contrast-[1.04]"
                />
              )}

              {/* Viñetas suaves izquierda e inferior para legibilidad sin oscurecer el repuesto */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-brand-black/75 via-brand-black/30 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-brand-black/65 to-transparent"
              />

              {/* Contenido del slide */}
              <div className="relative z-10 mx-auto flex min-h-[520px] w-full max-w-7xl flex-col justify-end px-4 pb-20 pt-28 sm:min-h-[600px] sm:pb-24 lg:min-h-[660px]">
                <div className="max-w-md space-y-4 sm:max-w-lg">
                  {index === 0 ? (
                    <h1 className="text-3xl font-bold leading-[1.08] tracking-tight text-brand-white drop-shadow-sm sm:text-5xl">
                      {slide.title}
                    </h1>
                  ) : (
                    <h2 className="text-3xl font-bold leading-[1.08] tracking-tight text-brand-white drop-shadow-sm sm:text-5xl">
                      {slide.title}
                    </h2>
                  )}

                  <p className="max-w-md text-sm font-medium leading-relaxed text-brand-white drop-shadow-sm sm:text-base">
                    {slide.subtitle}
                  </p>

                  {/* Botones compactos con lados inclinados, esquinas redondeadas y opacidad sutil */}
                  <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:flex-wrap sm:pl-1">
                    <Link
                      to={slide.primaryCta.to}
                      tabIndex={isActive ? 0 : -1}
                      className="group inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-brand-white opacity-85 shadow-md transition-all hover:bg-brand-primary-hover hover:opacity-100"
                    >
                      <span className="inline-flex skew-x-12 items-center gap-1.5">
                        {slide.primaryCta.label}
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </span>
                    </Link>
                    {slide.secondaryCta ? (
                      <Link
                        to={slide.secondaryCta.to}
                        tabIndex={isActive ? 0 : -1}
                        className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-secondary px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-brand-white opacity-85 shadow-md transition-all hover:opacity-100"
                      >
                        <span className="inline-flex skew-x-12 items-center gap-1.5">
                          {slide.secondaryCta.label}
                        </span>
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Barra inferior de controles */}
      <div className="absolute inset-x-0 bottom-0 z-20 mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-5">
        {/* Indicadores inclinados */}
        <div className="flex items-center gap-2" role="tablist">
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={index === activeIndex}
              aria-label={`Ir a diapositiva ${index + 1}: ${slide.title}`}
              onClick={() => setActiveIndex(index)}
              className={`h-1.5 -skew-x-12 transition-all ${
                index === activeIndex
                  ? 'w-10 bg-brand-white'
                  : 'w-5 bg-brand-silver hover:bg-brand-white'
              }`}
            />
          ))}
        </div>

        {/* Botones anterior / siguiente / pausa */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={isPaused ? 'Reanudar carrusel' : 'Pausar carrusel'}
            onClick={() => setIsPaused((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-brand-white/40 bg-brand-black/50 text-brand-white backdrop-blur-sm transition-colors hover:bg-brand-white hover:text-brand-black"
          >
            {isPaused ? (
              <Play className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Pause className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            aria-label="Diapositiva anterior"
            onClick={goPrev}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-brand-white/40 bg-brand-black/50 text-brand-white backdrop-blur-sm transition-colors hover:bg-brand-white hover:text-brand-black"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Siguiente diapositiva"
            onClick={goNext}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-brand-white/40 bg-brand-black/50 text-brand-white backdrop-blur-sm transition-colors hover:bg-brand-white hover:text-brand-black"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  )
}
