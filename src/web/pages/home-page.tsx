import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUp,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import karsysCoupeTurquoiseImg from '../../assets/karsys-coupe-turquoise.png'
import karsysEngineImg from '../../assets/karsys-engine.jpg'
import karsysHeroImg from '../../assets/karsys-hero.jpg'
import karsysSuspensionImg from '../../assets/karsys-suspension.jpg'
import karsysTransmissionImg from '../../assets/karsys-transmission.jpg'
import karsysWheelFrontImg from '../../assets/karsys-wheel-front.png'
import karsysWheelRearImg from '../../assets/karsys-wheel-rear.png'
import promoAiImg from '../../assets/promo-ai.jpg'
import promoBrakesImg from '../../assets/promo-brakes.jpg'
import promoClutchImg from '../../assets/promo-clutch.jpg'
import promoDrivetrainImg from '../../assets/promo-drivetrain.jpg'
import promoElectricalImg from '../../assets/promo-electrical.jpg'
import promoEngineImg from '../../assets/promo-engine.jpg'
import promoSuspensionImg from '../../assets/promo-suspension.jpg'
import { CURRENT_BCV_RATE } from '../../shared/data/mock-business'
import { formatDateVe, formatVes } from '../../shared/utils/formatters'
import {
  FeaturedCarousel,
  type FeaturedPromoItem,
} from '../components/featured-carousel'
import { HeroCarousel, type HeroSlide } from '../components/hero-carousel'

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'slide-catalogo',
    title: 'Encuentra el repuesto exacto para tu vehículo en Karsys',
    subtitle:
      'Compatibilidad verificada por vehículo, variable técnica determinante y precios transparentes en USD y bolívares a tasa oficial BCV.',
    imageSrc: karsysHeroImg,
    imageAlt: 'Sistema de frenado cerámico y componentes de precisión Karsys',
    videoSrc: '/videos/hero-frenos.mp4',
    primaryCta: { label: 'Explorar catálogo', to: '/catalogo' },
    secondaryCta: { label: 'Consultar al Asistente IA', to: '/asistente' },
  },
  {
    id: 'slide-asistente',
    title: 'Asistente Inteligente con respaldo técnico verificable',
    subtitle:
      'Describe la pieza en lenguaje natural y recibe candidatos con fuente técnica citada, nivel de confianza y disponibilidad real.',
    imageSrc: karsysTransmissionImg,
    imageAlt: 'Kit de embrague y engranajes de transmisión automotriz',
    videoSrc: '/videos/hero-transmision.mp4',
    primaryCta: { label: 'Probar Asistente IA', to: '/asistente' },
    secondaryCta: { label: 'Ver catálogo convencional', to: '/catalogo' },
  },
  {
    id: 'slide-motor',
    title: 'Ingeniería de aplicación sin margen de error',
    subtitle:
      'Guarda tus vehículos en tu perfil, filtra el catálogo en un clic y gestiona tus pedidos y garantías en línea.',
    imageSrc: karsysEngineImg,
    imageAlt: 'Filtros y kit de distribución automotriz de alta precisión',
    videoSrc: '/videos/hero-motor.mp4',
    primaryCta: { label: 'Ver líneas de motor', to: '/catalogo?categoria=Motor' },
    secondaryCta: { label: 'Crear cuenta', to: '/crear-cuenta' },
  },
]

const SHOWCASE_LINES = [
  {
    id: 'frenos',
    title: 'Frenos',
    tags: ['Cerámicos', 'OEM'],
    description:
      'Pastillas y discos ventilados validados por motorización y diámetro exacto.',
    imageSrc: karsysHeroImg,
    to: '/catalogo?categoria=Frenos',
  },
  {
    id: 'motor',
    title: 'Motor y Filtración',
    tags: ['1.6L · 2.0L', 'Distribución'],
    description:
      'Filtros sellados, correas de tiempo y tensores con equivalencias documentadas.',
    imageSrc: karsysEngineImg,
    to: '/catalogo?categoria=Motor',
  },
  {
    id: 'transmision',
    title: 'Transmisión',
    tags: ['Sincrónica', 'Automática'],
    description:
      'Kits de embrague y actuadores con desempate automático de variante.',
    imageSrc: karsysTransmissionImg,
    to: '/catalogo?categoria=Transmisi%C3%B3n',
  },
  {
    id: 'suspension',
    title: 'Suspensión y Encendido',
    tags: ['Gas', 'Alto rendimiento'],
    description:
      'Amortiguadores presurizados y bobinas de encendido de precisión.',
    imageSrc: karsysSuspensionImg,
    to: '/catalogo?categoria=Suspensi%C3%B3n',
  },
] as const

const EXCLUSIVE_PROMOS: readonly FeaturedPromoItem[] = [
  {
    id: 'promo-frenos',
    badge: '-15% OFF · Temporada',
    title: 'Frenos Cerámicos OEM',
    subtitle: 'Pastillas y discos ventilados con validación por diámetro exacto.',
    priceUsd: '42.00',
    imageSrc: promoBrakesImg,
    to: '/catalogo?categoria=Frenos',
  },
  {
    id: 'promo-embrague',
    badge: '-10% OFF · Destacado',
    title: 'Kits de Embrague Completos',
    subtitle: 'Disco, plato de presión y collarín verificados por transmisión.',
    priceUsd: '118.00',
    imageSrc: promoClutchImg,
    to: '/catalogo?categoria=Transmisi%C3%B3n',
  },
  {
    id: 'promo-suspension',
    badge: 'Más buscado',
    title: 'Suspensión y Encendido',
    subtitle: 'Amortiguadores presurizados y bobinas de alto rendimiento.',
    priceUsd: '58.00',
    imageSrc: promoSuspensionImg,
    to: '/catalogo?categoria=Suspensi%C3%B3n',
  },
  {
    id: 'promo-motor',
    badge: 'Mantenimiento',
    title: 'Motor y Filtración',
    subtitle: 'Correas de tiempo, tensores y filtros con equivalencia documentada.',
    priceUsd: '24.50',
    imageSrc: promoEngineImg,
    to: '/catalogo?categoria=Motor',
  },
  {
    id: 'promo-electrico',
    badge: 'Nuevo ingreso',
    title: 'Sistema Eléctrico y Sensores',
    subtitle: 'Alternadores, arranques y sensores OEM verificados por motorización.',
    priceUsd: '68.00',
    imageSrc: promoElectricalImg,
    to: '/catalogo?categoria=Encendido',
  },
  {
    id: 'promo-transmision',
    badge: 'Alta precisión',
    title: 'Tren Motriz y Cajas',
    subtitle: 'Engranajes, actuadores y componentes para cajas sincrónicas y automáticas.',
    priceUsd: '94.00',
    imageSrc: promoDrivetrainImg,
    to: '/catalogo?categoria=Transmisi%C3%B3n',
  },
  {
    id: 'promo-asistente',
    badge: 'Asistencia IA',
    title: 'Búsqueda Inteligente Karsys',
    subtitle: 'Describe la falla o pieza y obtén candidatos con fuente OEM citada.',
    priceUsd: null,
    imageSrc: promoAiImg,
    to: '/asistente',
  },
]

const DISCOVER_CARDS = [
  {
    id: 'disc-ingenieria',
    title:
      'Motor, suspensión y frenos — Repuestos validados por año y motorización exacta.',
    imageSrc: karsysEngineImg,
    to: '/catalogo',
  },
  {
    id: 'disc-respaldo',
    title:
      'Compra con respaldo — Garantías, seguimiento en línea y atención personalizada.',
    imageSrc: karsysTransmissionImg,
    to: '/mis-pedidos',
  },
] as const

/**
 * Página principal pública de Karsys inspirada en Porsche,
 * sobre fondo blanco con paleta completa y botones de lados inclinados.
 */
export function HomePage() {
  const categoriesRef = useRef<HTMLElement | null>(null)
  const finderRef = useRef<HTMLElement | null>(null)
  const rearWheelRef = useRef<HTMLImageElement | null>(null)
  const frontWheelRef = useRef<HTMLImageElement | null>(null)
  const wheelMotionRef = useRef({
    angle: 0,
    velocity: 0,
    lastScrollY: 0,
    lastTime: 0,
    rafId: 0,
  })
  const [isCategoriesInView, setIsCategoriesInView] = useState(false)
  const [isFinderInView, setIsFinderInView] = useState(false)

  // Rines con giro continuo suave que aceleran al bajar e invierten hacia atrás al subir
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    const motion = wheelMotionRef.current
    motion.lastScrollY = window.scrollY
    motion.lastTime = window.performance.now()

    const BASE_CRUISE_DEG_PER_SEC = 42

    const onScroll = () => {
      const currentY = window.scrollY
      const deltaY = currentY - motion.lastScrollY
      motion.lastScrollY = currentY
      motion.velocity = Math.max(
        -780,
        Math.min(780, motion.velocity + deltaY * 4.2),
      )
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - motion.lastTime) / 1000))
      motion.lastTime = now

      motion.angle =
        (motion.angle + (BASE_CRUISE_DEG_PER_SEC + motion.velocity) * dt) % 360
      motion.velocity *= Math.exp(-5.2 * dt)
      if (Math.abs(motion.velocity) < 0.1) {
        motion.velocity = 0
      }

      const transformValue = `translate3d(0, 0, 0) rotate(${motion.angle.toFixed(2)}deg)`
      if (rearWheelRef.current) {
        rearWheelRef.current.style.transform = transformValue
      }
      if (frontWheelRef.current) {
        frontWheelRef.current.style.transform = transformValue
      }

      motion.rafId = window.requestAnimationFrame(tick)
    }

    motion.rafId = window.requestAnimationFrame(tick)
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      window.removeEventListener('scroll', onScroll)
      if (motion.rafId !== 0) {
        window.cancelAnimationFrame(motion.rafId)
        motion.rafId = 0
      }
    }
  }, [])

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      return
    }

    const categoriesEl = categoriesRef.current
    const finderEl = finderRef.current

    const categoriesObserver = categoriesEl
      ? new IntersectionObserver(
          (entries) => {
            const entry = entries[0]
            if (entry) {
              setIsCategoriesInView(entry.isIntersecting)
            }
          },
          { threshold: 0.25, rootMargin: '-8% 0px -15% 0px' },
        )
      : null

    const finderObserver = finderEl
      ? new IntersectionObserver(
          (entries) => {
            const entry = entries[0]
            if (entry) {
              setIsFinderInView(entry.isIntersecting)
            }
          },
          { threshold: 0.35, rootMargin: '-10% 0px -10% 0px' },
        )
      : null

    if (categoriesEl && categoriesObserver) {
      categoriesObserver.observe(categoriesEl)
    }
    if (finderEl && finderObserver) {
      finderObserver.observe(finderEl)
    }

    return () => {
      categoriesObserver?.disconnect()
      finderObserver?.disconnect()
    }
  }, [])

  // Todo el lienzo compartido (sección 2 + sección 3) está en negro en las tarjetas
  // y cambia suavemente a blanco puro al bajar a «Encuentra el repuesto exacto...»
  const isDarkCanvas = isCategoriesInView && !isFinderInView

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="w-full bg-brand-white text-brand-black">
      {/* 1. Carrusel Hero interactivo */}
      <HeroCarousel slides={HERO_SLIDES} />

      {/* Lienzo único compartido para sección 2 y sección 3 (transición estilo Porsche) */}
      <div
        className={`w-full transition-colors duration-700 ease-in-out ${
          isDarkCanvas
            ? 'bg-brand-black text-brand-white'
            : 'bg-brand-white text-brand-black'
        }`}
      >
        {/* 2. Grilla 2x2 de tarjetas fotográficas */}
        <section
          ref={categoriesRef}
          aria-labelledby="lineas-heading"
          className="mx-auto w-full max-w-6xl px-4 pb-16 pt-14 sm:pb-20 sm:pt-16"
        >
          <div className="mb-7 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <h2
              id="lineas-heading"
              className={`text-2xl font-bold tracking-tight transition-colors duration-700 sm:text-3xl ${
                isDarkCanvas ? 'text-brand-white' : 'text-brand-black'
              }`}
            >
              Explora por categoría técnica
            </h2>
            <Link
              to="/catalogo"
              className={`inline-flex items-center gap-1.5 text-sm font-semibold transition-colors duration-700 hover:underline ${
                isDarkCanvas ? 'text-brand-secondary' : 'text-brand-primary'
              }`}
            >
              Ver todo el catálogo
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {SHOWCASE_LINES.map((item) => (
              <Link
                key={item.id}
                to={item.to}
                className="group relative block aspect-[16/10] overflow-hidden rounded-2xl bg-brand-black shadow-md"
              >
                <img
                  src={item.imageSrc}
                  alt={item.title}
                  className="h-full w-full object-cover object-center brightness-110 contrast-[1.04] transition-all duration-500 group-hover:scale-105 group-hover:brightness-125"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 transition-opacity duration-500 group-hover:opacity-80"
                  style={{
                    backgroundImage:
                      'linear-gradient(to top, rgb(var(--brand-black-rgb) / 0.84) 0%, rgb(var(--brand-black-rgb) / 0.38) 50%, transparent 100%)',
                  }}
                />

                {/* Título superior con degradado Turquesa hacia abajo */}
                <div
                  className="absolute inset-x-0 top-0 px-5 pb-10 pt-4"
                  style={{
                    backgroundImage:
                      'linear-gradient(to bottom, rgb(var(--brand-secondary-rgb) / 0.95) 0%, rgb(var(--brand-secondary-rgb) / 0.55) 55%, transparent 100%)',
                  }}
                >
                  <h3 className="text-xl font-bold tracking-wide text-brand-white drop-shadow-sm sm:text-2xl">
                    {item.title}
                  </h3>
                </div>

                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      {item.tags.map((tag, idx) => (
                        <span
                          key={tag}
                          className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold text-brand-white shadow-sm ${
                            idx === 0 ? 'bg-brand-secondary' : 'bg-brand-primary'
                          }`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <p className="max-w-sm text-xs leading-relaxed text-brand-white">
                      {item.description}
                    </p>
                  </div>

                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-white text-brand-black shadow-sm transition-transform group-hover:translate-x-1">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 3. Sección editorial dividida: cabecera + Tasa BCV a la izquierda, vitrina de amortiguadores a la derecha */}
        <section ref={finderRef} className="w-full">
          <div className="mx-auto w-full max-w-7xl px-4 pb-24 pt-14 lg:pb-32 lg:pt-20">
            <div className="grid grid-cols-1 items-stretch gap-7 lg:grid-cols-12">
              {/* Columna izquierda: Cabecera, botones y tarjeta única de Tasa BCV alineada a la altura del video */}
              <div className="flex flex-col justify-between gap-7 lg:col-span-7">
                <div className="space-y-5">
                  <div className="max-w-2xl space-y-3">
                    <h2
                      className={`text-3xl font-bold leading-tight tracking-tight transition-colors duration-700 sm:text-5xl ${
                        isDarkCanvas ? 'text-brand-white/90' : 'text-brand-black'
                      }`}
                    >
                      Encuentra el repuesto exacto para tu vehículo,{' '}
                      <span className="text-brand-primary">
                        sin margen de error.
                      </span>
                    </h2>
                    <p
                      className={`text-sm leading-relaxed transition-colors duration-700 sm:text-base ${
                        isDarkCanvas
                          ? 'text-brand-silver'
                          : 'text-brand-black/75'
                      }`}
                    >
                      Compatibilidad respaldada por variable técnica
                      determinante, asistencia inteligente verificable y precios
                      transparentes en USD y bolívares.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pl-1">
                    <Link
                      to="/catalogo"
                      className="group inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
                    >
                      <span className="inline-flex skew-x-12 items-center gap-1.5">
                        Ver catálogo completo
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </span>
                    </Link>
                    <Link
                      to="/asistente"
                      className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-secondary px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-opacity hover:opacity-90"
                    >
                      <span className="inline-flex skew-x-12 items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Asistente IA
                      </span>
                    </Link>
                  </div>
                </div>

                {/* Tarjeta única de Tasa oficial BCV */}
                <div className="flex flex-col justify-between rounded-3xl border border-brand-silver/30 bg-brand-white p-6 text-brand-black shadow-lg sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-brand-secondary">
                      <span
                        className="h-2.5 w-2.5 rounded-full bg-brand-secondary"
                        aria-hidden="true"
                      />
                      Tasa {CURRENT_BCV_RATE.source}:{' '}
                      {formatVes(CURRENT_BCV_RATE.rateVesPerUsd)} / USD
                    </span>
                    <span className="rounded-full bg-brand-silver/15 px-3 py-1 text-[11px] font-semibold text-brand-black/70">
                      Vigente {formatDateVe(CURRENT_BCV_RATE.effectiveDate)}
                    </span>
                  </div>

                  <div className="my-5 space-y-2">
                    <p className="text-4xl font-bold tracking-tight text-brand-black sm:text-5xl">
                      {formatVes(CURRENT_BCV_RATE.rateVesPerUsd)}
                    </p>
                    <p className="text-sm leading-relaxed text-brand-black/75">
                      Conversión automática en cada repuesto a tasa oficial del
                      Banco Central de Venezuela, congelada al confirmar tu
                      pedido.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-brand-silver/25 pt-4 text-[11px] font-semibold">
                    <span className="rounded-full bg-brand-primary/10 px-3 py-1 text-brand-primary">
                      Precios en USD y VES
                    </span>
                    <span className="rounded-full bg-brand-secondary/10 px-3 py-1 text-brand-secondary">
                      Disponibilidad real
                    </span>
                    <span className="rounded-full bg-brand-silver/20 px-3 py-1 text-brand-black">
                      Respaldo en garantía
                    </span>
                  </div>
                </div>
              </div>

              {/* Columna derecha: Video vertical del amortiguador con título y texto centrados abajo */}
              <Link
                to="/catalogo?categoria=Suspensi%C3%B3n"
                className="group relative flex min-h-[480px] flex-col justify-end overflow-hidden rounded-3xl bg-brand-black shadow-2xl sm:min-h-[540px] lg:col-span-5 lg:h-full"
              >
                <video
                  src="/videos/karsys-amortiguador.mp4"
                  poster={karsysSuspensionImg}
                  autoPlay
                  muted
                  loop
                  playsInline
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2"
                  style={{
                    backgroundImage:
                      'linear-gradient(to top, rgb(var(--brand-black-rgb) / 0.92) 0%, rgb(var(--brand-black-rgb) / 0.58) 55%, transparent 100%)',
                  }}
                />

                <div className="relative z-10 space-y-2.5 px-5 pb-7 text-center">
                  <h3 className="text-xl font-bold leading-snug tracking-tight text-brand-white drop-shadow-sm sm:text-2xl">
                    Amortiguadores exactos para tu vehículo
                  </h3>
                  <p className="mx-auto max-w-xs text-xs leading-relaxed text-brand-white/90 sm:text-sm">
                    Validados por modelo, año y eje delantero o trasero para
                    estabilidad y ajuste sin errores.
                  </p>
                </div>
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* 4. Franja editorial degradada Vinotinto -> Turquesa + carrusel circular con foco central */}
      <section className="w-full bg-gradient-to-br from-brand-primary via-brand-primary to-brand-secondary py-14 text-brand-white sm:py-16">
        <div className="space-y-10">
          <div className="mx-auto max-w-2xl space-y-3 px-4 text-center">
            <h2 className="text-2xl font-bold tracking-tight text-brand-white sm:text-4xl">
              Repuestos destacados y descuentos de temporada en Karsys
            </h2>
            <p className="text-sm text-brand-white">
              Precios actualizados en USD y bolívares con despacho o retiro en
              tienda.
            </p>
          </div>

          <FeaturedCarousel items={EXCLUSIVE_PROMOS} />
        </div>
      </section>

      {/* 5. Sección «Descubre más sobre Karsys» abrazada por el coupé Turquesa dividido */}
      <section
        aria-labelledby="descubre-heading"
        className="w-full overflow-hidden bg-brand-white pb-12 pt-14 sm:pb-14 sm:pt-16"
      >
        <div className="mx-auto max-w-7xl px-4">
          <h2
            id="descubre-heading"
            className="mb-4 text-center text-3xl font-bold uppercase tracking-wide text-brand-black sm:text-4xl"
          >
            Descubre más sobre Karsys
          </h2>
        </div>

        {/* Escena editorial: mitad trasera izquierda + 2 tarjetas al centro + mitad delantera derecha */}
        <div className="mx-auto flex w-full max-w-[1640px] items-center justify-center px-4 lg:px-2">
          {/* Mitad trasera del auto (izquierda) con rin giratorio */}
          <div
            aria-hidden="true"
            className="pointer-events-none relative -mr-5 hidden h-[340px] w-[220px] shrink-0 select-none overflow-hidden lg:block xl:-mr-6 xl:h-[430px] xl:w-[280px] 2xl:h-[480px] 2xl:w-[315px]"
          >
            <div
              className="absolute left-0 top-0 h-full"
              style={{ aspectRatio: '1376 / 768' }}
            >
              <img
                src={karsysCoupeTurquoiseImg}
                alt=""
                className="h-full w-full select-none"
              />
              <img
                ref={rearWheelRef}
                src={karsysWheelRearImg}
                alt=""
                className="pointer-events-none absolute select-none will-change-transform"
                style={{
                  left: '14.9709%',
                  top: '52.9297%',
                  width: '12.2093%',
                  height: '21.875%',
                  backfaceVisibility: 'hidden',
                }}
              />
            </div>
          </div>

          {/* 2 bloques centrales de Karsys */}
          <div className="relative z-10 grid w-full max-w-xl grid-cols-1 gap-4 md:grid-cols-2 lg:mt-5 lg:gap-4 xl:mt-6 xl:max-w-2xl xl:gap-5 2xl:max-w-3xl">
            {DISCOVER_CARDS.map((card) => (
              <Link
                key={card.id}
                to={card.to}
                className="group relative block aspect-[16/10] overflow-hidden rounded-2xl bg-brand-black shadow-lg ring-4 ring-brand-white"
              >
                <img
                  src={card.imageSrc}
                  alt={card.title}
                  className="h-full w-full object-cover object-center transition-all duration-500 group-hover:scale-105 group-hover:brightness-125"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 transition-opacity duration-500 group-hover:opacity-80"
                  style={{
                    backgroundImage:
                      'linear-gradient(to top, rgb(var(--brand-black-rgb) / 0.92) 0%, rgb(var(--brand-black-rgb) / 0.52) 40%, transparent 75%)',
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
                  <p className="text-xs font-semibold leading-snug text-brand-white sm:text-sm">
                    {card.title}
                  </p>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-white text-brand-black shadow-sm transition-transform group-hover:translate-x-1">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>

          {/* Mitad delantera del mismo auto (derecha) con rin giratorio */}
          <div
            aria-hidden="true"
            className="pointer-events-none relative -ml-5 hidden h-[340px] w-[220px] shrink-0 select-none overflow-hidden lg:block xl:-ml-6 xl:h-[430px] xl:w-[280px] 2xl:h-[480px] 2xl:w-[315px]"
          >
            <div
              className="absolute right-0 top-0 h-full"
              style={{ aspectRatio: '1376 / 768' }}
            >
              <img
                src={karsysCoupeTurquoiseImg}
                alt=""
                className="h-full w-full select-none"
              />
              <img
                ref={frontWheelRef}
                src={karsysWheelFrontImg}
                alt=""
                className="pointer-events-none absolute select-none will-change-transform"
                style={{
                  left: '71.984%',
                  top: '53.6458%',
                  width: '11.9186%',
                  height: '21.3542%',
                  backfaceVisibility: 'hidden',
                }}
              />
            </div>
          </div>
        </div>

        <div className="mt-16 flex justify-center">
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex flex-col items-center gap-1 text-xs font-semibold text-brand-silver transition-colors hover:text-brand-primary"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
            Volver arriba
          </button>
        </div>
      </section>
    </div>
  )
}
