import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Car,
  Check,
  CheckCircle2,
  ChevronRight,
  FileText,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  Tag,
  Truck,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import promoBrakesImg from '../../assets/promo-brakes.jpg'
import promoClutchImg from '../../assets/promo-clutch.jpg'
import promoElectricalImg from '../../assets/promo-electrical.jpg'
import promoEngineImg from '../../assets/promo-engine.jpg'
import promoSuspensionImg from '../../assets/promo-suspension.jpg'
import { AvailabilityBadge } from '../../shared/components/availability-badge'
import { CurrencyAmount } from '../../shared/components/currency-amount'
import {
  CURRENT_BCV_RATE,
  buildWhatsAppUrl,
} from '../../shared/data/mock-business'
import {
  MOCK_CATALOG_PARTS,
  MOCK_VEHICLES,
  isPromotionActive,
  normalizeCode,
} from '../../shared/data/mock-catalog'
import { formatVes } from '../../shared/utils/formatters'
import { useClientSession } from '../context/use-client-session'

const CATEGORY_IMAGES: Record<string, string> = {
  Frenos: promoBrakesImg,
  Filtración: promoEngineImg,
  Motor: promoEngineImg,
  Encendido: promoSuspensionImg,
  Suspensión: promoSuspensionImg,
  Transmisión: promoClutchImg,
}

interface QuoteFormErrors {
  customerName?: string
  phone?: string
  vehicleNote?: string
}

interface SubmittedQuoteRequest {
  requestNumber: string
  createdAt: string
  customerName: string
  phone: string
  email: string
  vehicleNote: string
  quantity: number
  notes: string
}

/**
 * Página de detalle de producto (PDP) estilo e-commerce moderno de Karsys:
 * breadcrumb limpio, vitrina visual a la izquierda, panel de compra/cotización
 * sin cajas pesadas a la derecha, ficha técnica estructurada y relacionados.
 */
export function PartDetailPage() {
  const { code = '' } = useParams<{ code: string }>()
  const [searchParams] = useSearchParams()
  const { session, addToCart } = useClientSession()

  const part = useMemo(
    () =>
      MOCK_CATALOG_PARTS.find(
        (item) => normalizeCode(item.code) === normalizeCode(code),
      ),
    [code],
  )

  const compatibleList = useMemo(() => {
    if (!part) return []
    return part.compatibleVehicles
      .map((compat) => {
        const vehicle = MOCK_VEHICLES.find((v) => v.id === compat.vehicleId)
        if (!vehicle) return null
        return {
          id: `${compat.vehicleId}-${compat.variant ?? 'base'}`,
          label: `${vehicle.brand} ${vehicle.model} ${vehicle.year}`,
          variant: compat.variant,
        }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
  }, [part])

  const relatedParts = useMemo(() => {
    if (!part) return []
    const sameCategory = MOCK_CATALOG_PARTS.filter(
      (item) =>
        item.publicId !== part.publicId && item.category === part.category,
    )
    const others = MOCK_CATALOG_PARTS.filter(
      (item) =>
        item.publicId !== part.publicId && item.category !== part.category,
    )
    return [...sameCategory, ...others].slice(0, 3)
  }, [part])

  const defaultVehicleText = compatibleList[0]
    ? `${compatibleList[0].label}${compatibleList[0].variant ? ` · ${compatibleList[0].variant}` : ''}`
    : ''

  const [quantity, setQuantity] = useState(1)
  const [justAdded, setJustAdded] = useState(false)
  const [showQuoteForm, setShowQuoteForm] = useState(
    () => part?.priceUsd === null && searchParams.get('cotizar') === '1',
  )

  const [customerName, setCustomerName] = useState(session?.fullName ?? '')
  const [email, setEmail] = useState(session?.email ?? '')
  const [phone, setPhone] = useState('')
  const [vehicleNote, setVehicleNote] = useState(defaultVehicleText)
  const [notes, setNotes] = useState('')
  const [quoteErrors, setQuoteErrors] = useState<QuoteFormErrors>({})
  const [submittedQuote, setSubmittedQuote] =
    useState<SubmittedQuoteRequest | null>(null)

  if (!part) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-primary/10 text-brand-primary">
          <FileText className="h-8 w-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-2xl font-bold text-brand-black">
          Repuesto no encontrado
        </h1>
        <p className="mt-2 max-w-md text-sm text-brand-black/70">
          No encontramos una ficha con el código indicado en el catálogo actual.
        </p>
        <Link
          to="/catalogo"
          className="mt-6 inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-6 py-3 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm hover:bg-brand-primary-hover"
        >
          <span className="skew-x-12">Volver al catálogo</span>
        </Link>
      </div>
    )
  }

  const categoryImage = CATEGORY_IMAGES[part.category] ?? promoElectricalImg
  const promoActive = isPromotionActive(part)
  const canAddToCart = part.priceUsd !== null && part.availability !== 'AGOTADO'

  const handleAddToCart = () => {
    if (!canAddToCart) return
    addToCart(part, quantity)
    setJustAdded(true)
    window.setTimeout(() => setJustAdded(false), 1600)
  }

  const handleQuoteSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: QuoteFormErrors = {}
    if (!customerName.trim()) {
      nextErrors.customerName = 'VAL-001: Ingresa tu nombre o empresa.'
    }
    if (!phone.trim()) {
      nextErrors.phone =
        'VAL-001: Ingresa un teléfono o WhatsApp de contacto.'
    }
    if (!vehicleNote.trim()) {
      nextErrors.vehicleNote =
        'VAL-001: Indica el vehículo (marca, modelo y año).'
    }

    if (Object.keys(nextErrors).length > 0) {
      setQuoteErrors(nextErrors)
      return
    }

    setQuoteErrors({})

    const numericSuffix = String((Date.now() % 8999) + 1000)
    setSubmittedQuote({
      requestNumber: `SOL-2026-${numericSuffix}`,
      createdAt: new Date().toISOString(),
      customerName: customerName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      vehicleNote: vehicleNote.trim(),
      quantity,
      notes: notes.trim(),
    })
  }

  const whatsappQuoteUrl = submittedQuote
    ? buildWhatsAppUrl(
        `Hola Karsys, envío mi solicitud de cotización ${submittedQuote.requestNumber} (pendiente de precio): ${submittedQuote.quantity}x ${part.name} (${part.code}) para ${submittedQuote.vehicleNote}. Cliente: ${submittedQuote.customerName} (${submittedQuote.phone}).`,
      )
    : buildWhatsAppUrl(
        `Hola Karsys, quiero solicitar cotización para ${quantity}x ${part.name} (${part.code}).`,
      )

  return (
    <div className="w-full bg-brand-white text-brand-black">
      {/* 1. Barra superior limpia estilo e-commerce: breadcrumb + tasa BCV */}
      <div className="border-b border-brand-silver/20 bg-brand-white">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <nav
            aria-label="Ruta de navegación"
            className="flex flex-wrap items-center gap-1.5 text-xs text-brand-black/60"
          >
            <Link to="/" className="transition-colors hover:text-brand-primary">
              Inicio
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-brand-silver" aria-hidden="true" />
            <Link
              to="/catalogo"
              className="transition-colors hover:text-brand-primary"
            >
              Catálogo
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-brand-silver" aria-hidden="true" />
            <Link
              to={`/catalogo?categoria=${encodeURIComponent(part.category)}`}
              className="transition-colors hover:text-brand-primary"
            >
              {part.category}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-brand-silver" aria-hidden="true" />
            <span className="font-bold text-brand-black">{part.code}</span>
          </nav>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-secondary">
            <span
              className="h-2 w-2 rounded-full bg-brand-secondary"
              aria-hidden="true"
            />
            Tasa {CURRENT_BCV_RATE.source}:{' '}
            {formatVes(CURRENT_BCV_RATE.rateVesPerUsd)} / USD
          </span>
        </div>
      </div>

      {/* 2. Bloque principal de producto: galería limpia izquierda + panel de compra derecha */}
      <div className="mx-auto w-full max-w-7xl px-4 pb-28 pt-8 sm:px-6 sm:pb-36 sm:pt-10">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
          {/* Izquierda: Galería protagonista (7 columnas en desktop) */}
          <div className="space-y-4 lg:col-span-7">
            <div className="relative aspect-[16/11] w-full overflow-hidden rounded-3xl bg-brand-black shadow-lg">
              <img
                src={categoryImage}
                alt={`${part.brand} ${part.name}`}
                className="h-full w-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage:
                    'linear-gradient(to top, rgb(var(--brand-black-rgb) / 0.55) 0%, transparent 45%)',
                }}
              />

              {promoActive && part.promotionDiscountPercent ? (
                <span className="absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-full bg-brand-primary px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-md">
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  {part.promotionDiscountPercent}% OFF
                </span>
              ) : null}

              <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-brand-black/75 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-white backdrop-blur-sm">
                  {part.brand} · {part.code}
                </span>
                <span className="rounded-full bg-brand-white/95 px-3 py-1 text-[11px] font-bold text-brand-black shadow-sm">
                  {part.category}
                </span>
              </div>
            </div>

            {/* Franja compacta de garantías de compra debajo de la foto */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-3 rounded-2xl bg-brand-silver/10 px-4 py-3">
                <Truck
                  className="h-4 w-4 shrink-0 text-brand-primary"
                  aria-hidden="true"
                />
                <div className="text-xs">
                  <p className="font-bold text-brand-black">Despacho rápido</p>
                  <p className="text-[11px] text-brand-black/65">
                    Envío coordinado
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-2xl bg-brand-silver/10 px-4 py-3">
                <Store
                  className="h-4 w-4 shrink-0 text-brand-secondary"
                  aria-hidden="true"
                />
                <div className="text-xs">
                  <p className="font-bold text-brand-black">Retiro en tienda</p>
                  <p className="text-[11px] text-brand-black/65">
                    Mostrador Karsys
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-2xl bg-brand-silver/10 px-4 py-3">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-brand-secondary"
                  aria-hidden="true"
                />
                <div className="text-xs">
                  <p className="font-bold text-brand-black">Garantía OEM</p>
                  <p className="text-[11px] text-brand-black/65">
                    Fuente verificada
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Derecha: Panel editorial de compra limpio (sin caja pesada, 5 columnas sticky) */}
          <div className="space-y-6 lg:sticky lg:top-24 lg:col-span-5">
            {/* Marca, SKU y estado */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand-secondary">
                {part.brand} · {part.code}
              </span>
              <AvailabilityBadge status={part.availability} />
            </div>

            {/* Título y descripción */}
            <div className="space-y-2.5">
              <h1 className="text-2xl font-bold leading-tight tracking-tight text-brand-black sm:text-3xl">
                {part.name}
              </h1>
              <p className="text-sm leading-relaxed text-brand-black/75">
                {part.description}
              </p>
            </div>

            {/* Precio prominente directo sobre blanco (estilo e-commerce moderno) */}
            <div className="border-y border-brand-silver/25 py-5">
              <CurrencyAmount
                priceUsd={part.priceUsd}
                exchangeRate={CURRENT_BCV_RATE}
                showRateDate
                size="lg"
                nullPriceLabel="Precio por confirmar"
              />
            </div>

            {/* Chips de compatibilidad y variable determinante (RN-01) */}
            {(part.determinantVariableName && part.determinantVariableValue) ||
            compatibleList.length > 0 ? (
              <div className="space-y-3">
                {part.determinantVariableName &&
                part.determinantVariableValue ? (
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-primary/5 px-4 py-3 text-xs">
                    <span className="inline-flex items-center gap-2 font-bold uppercase tracking-wider text-brand-primary">
                      <SlidersHorizontal
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      {part.determinantVariableName}
                    </span>
                    <span className="rounded-full bg-brand-primary px-3 py-0.5 font-bold text-brand-white">
                      {part.determinantVariableValue}
                    </span>
                  </div>
                ) : null}

                {compatibleList.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-brand-black/70">
                      <Car
                        className="h-3.5 w-3.5 text-brand-secondary"
                        aria-hidden="true"
                      />
                      Compatible con:
                    </span>
                    {compatibleList.map((veh) => (
                      <span
                        key={veh.id}
                        className="rounded-full bg-brand-silver/15 px-3 py-1 font-semibold text-brand-black"
                      >
                        {veh.label}
                        {veh.variant ? ` · ${veh.variant}` : ''}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Selector de cantidad + CTAs deportivos Karsys */}
            <div className="space-y-3.5 pt-1">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-black/75">
                  Cantidad
                </span>
                <div className="inline-flex items-center gap-1 rounded-full bg-brand-silver/15 p-1">
                  <button
                    type="button"
                    aria-label="Disminuir cantidad"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-white text-brand-black shadow-sm transition-colors hover:bg-brand-primary hover:text-brand-white"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="min-w-[32px] text-center text-sm font-bold text-brand-black">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Aumentar cantidad"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-white text-brand-black shadow-sm transition-colors hover:bg-brand-primary hover:text-brand-white"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 px-1">
                {part.priceUsd !== null ? (
                  <>
                    <button
                      type="button"
                      disabled={!canAddToCart}
                      onClick={handleAddToCart}
                      className={`inline-flex w-full -skew-x-12 items-center justify-center rounded-md px-6 py-3.5 text-xs font-bold uppercase tracking-[0.14em] shadow-sm transition-colors ${
                        canAddToCart
                          ? 'bg-brand-primary text-brand-white hover:bg-brand-primary-hover'
                          : 'cursor-not-allowed bg-brand-silver text-brand-white opacity-60'
                      }`}
                    >
                      <span className="inline-flex skew-x-12 items-center gap-2">
                        {justAdded ? (
                          <>
                            <Check className="h-4 w-4" aria-hidden="true" />
                            Agregado al carrito
                          </>
                        ) : (
                          <>
                            <ShoppingCart
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                            {part.availability === 'AGOTADO'
                              ? 'Agotado'
                              : 'Agregar al carrito'}
                          </>
                        )}
                      </span>
                    </button>
                    <p className="text-center text-xs text-brand-black/60">
                      ¿Quieres cotizar varios repuestos? Agrégalos al{' '}
                      <Link
                        to="/carrito"
                        className="font-bold text-brand-secondary hover:underline"
                      >
                        carrito
                      </Link>{' '}
                      y elige <strong>Cotizar estos repuestos</strong>.
                    </p>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuoteForm(true)
                      setSubmittedQuote(null)
                    }}
                    className="inline-flex w-full -skew-x-12 items-center justify-center rounded-md border border-brand-secondary bg-brand-secondary px-6 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-brand-white shadow-sm transition-opacity hover:opacity-90"
                  >
                    <span className="inline-flex skew-x-12 items-center gap-2">
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      Solicitar cotización
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Solicitud de cotización SOLO para repuestos sin precio configurado */}
        {part.priceUsd === null && showQuoteForm ? (
          <div className="mt-10">
            {submittedQuote ? (
              <section
                role="status"
                aria-label="Confirmación de solicitud de cotización"
                className="overflow-hidden rounded-3xl border border-brand-secondary/35 bg-brand-white shadow-xl"
              >
                <div
                  className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 text-brand-white"
                  style={{
                    backgroundImage:
                      'linear-gradient(135deg, var(--brand-primary) 0%, var(--brand-black) 100%)',
                  }}
                >
                  <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em]">
                    <CheckCircle2
                      className="h-4 w-4 text-brand-secondary"
                      aria-hidden="true"
                    />
                    Solicitud recibida · pendiente de precio
                  </span>
                  <span className="rounded-full bg-brand-white/15 px-3 py-0.5 font-mono text-xs font-bold">
                    {submittedQuote.requestNumber}
                  </span>
                </div>

                <div className="space-y-4 p-6">
                  <p className="text-sm leading-relaxed text-brand-black/80">
                    ¡Gracias, <strong>{submittedQuote.customerName}</strong>!
                    Recibimos tu solicitud para{' '}
                    <strong>
                      {submittedQuote.quantity}x {part.name} ({part.code})
                    </strong>
                    . Un asesor comercial verificará precio y disponibilidad;{' '}
                    <strong>
                      la vigencia comenzará cuando se emita la oferta formal
                    </strong>
                    .
                  </p>

                  <div className="grid grid-cols-1 gap-3 rounded-2xl bg-brand-silver/10 p-4 text-xs text-brand-black/80 sm:grid-cols-3">
                    <div>
                      <p className="font-bold uppercase tracking-wider text-brand-silver">
                        Vehículo
                      </p>
                      <p className="mt-0.5 font-semibold text-brand-black">
                        {submittedQuote.vehicleNote}
                      </p>
                    </div>
                    <div>
                      <p className="font-bold uppercase tracking-wider text-brand-silver">
                        Contacto
                      </p>
                      <p className="mt-0.5 font-semibold text-brand-black">
                        {submittedQuote.phone}
                        {submittedQuote.email
                          ? ` · ${submittedQuote.email}`
                          : ''}
                      </p>
                    </div>
                    <div>
                      <p className="font-bold uppercase tracking-wider text-brand-silver">
                        Estado de oferta
                      </p>
                      <p className="mt-0.5 font-semibold text-brand-secondary">
                        Pendiente de precio · Vigencia al emitir oferta
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 px-1">
                    <a
                      href={whatsappQuoteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-secondary px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-opacity hover:opacity-90"
                    >
                      <span className="inline-flex skew-x-12 items-center gap-2">
                        <MessageCircle
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        Enviar por WhatsApp
                      </span>
                    </a>

                    <button
                      type="button"
                      onClick={() => setSubmittedQuote(null)}
                      className="rounded-full border border-brand-silver/50 px-4 py-2 text-xs font-bold text-brand-black transition-colors hover:border-brand-primary hover:text-brand-primary"
                    >
                      Nueva solicitud
                    </button>
                  </div>
                </div>
              </section>
            ) : (
              <form
                onSubmit={handleQuoteSubmit}
                noValidate
                aria-label="Formulario de solicitud de cotización"
                className="space-y-5 rounded-3xl border border-brand-secondary/35 bg-brand-white p-6 shadow-xl sm:p-7"
              >
                <div className="flex items-start justify-between gap-3 border-b border-brand-silver/20 pb-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-secondary">
                      Precio por confirmar
                    </p>
                    <h2 className="text-lg font-bold text-brand-black">
                      Solicitar cotización para {part.code}
                    </h2>
                    <p className="text-xs text-brand-black/65">
                      Envía tu solicitud y un asesor te emitirá el precio
                      actualizado. La vigencia inicia cuando se emite la oferta.
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Cerrar formulario de cotización"
                    onClick={() => setShowQuoteForm(false)}
                    className="rounded-full p-1.5 text-brand-silver transition-colors hover:bg-brand-silver/15 hover:text-brand-black"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label
                      htmlFor="quote-name"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                    >
                      Nombre completo *
                    </label>
                    <input
                      id="quote-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ej. Alondra León"
                      className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:bg-brand-white focus:outline-none"
                    />
                    {quoteErrors.customerName ? (
                      <p
                        role="alert"
                        className="mt-1 flex items-center gap-1 text-xs font-medium text-brand-primary"
                      >
                        <AlertCircle
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        {quoteErrors.customerName}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="quote-phone"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                    >
                      Teléfono / WhatsApp *
                    </label>
                    <input
                      id="quote-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Ej. 0414-5550199"
                      className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:bg-brand-white focus:outline-none"
                    />
                    {quoteErrors.phone ? (
                      <p
                        role="alert"
                        className="mt-1 flex items-center gap-1 text-xs font-medium text-brand-primary"
                      >
                        <AlertCircle
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        {quoteErrors.phone}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="quote-vehicle"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                    >
                      Vehículo y año *
                    </label>
                    <input
                      id="quote-vehicle"
                      type="text"
                      value={vehicleNote}
                      onChange={(e) => setVehicleNote(e.target.value)}
                      placeholder="Ej. Toyota Corolla 2015 1.6L"
                      className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:bg-brand-white focus:outline-none"
                    />
                    {quoteErrors.vehicleNote ? (
                      <p
                        role="alert"
                        className="mt-1 flex items-center gap-1 text-xs font-medium text-brand-primary"
                      >
                        <AlertCircle
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        {quoteErrors.vehicleNote}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="quote-email"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                    >
                      Correo (opcional)
                    </label>
                    <input
                      id="quote-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="correo@ejemplo.com"
                      className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:bg-brand-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="quote-notes"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                  >
                    Notas adicionales (opcional)
                  </label>
                  <input
                    id="quote-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Indica si requieres despacho, entrega en tienda o alguna aclaración..."
                    className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:bg-brand-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-1">
                  <p className="text-xs text-brand-black/60">
                    Solicitando <strong>{quantity}</strong>{' '}
                    {quantity === 1 ? 'unidad' : 'unidades'} de{' '}
                    <strong>{part.code}</strong>
                  </p>
                  <button
                    type="submit"
                    className="group inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-6 py-3 text-xs font-bold uppercase tracking-[0.14em] text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
                  >
                    <span className="inline-flex skew-x-12 items-center gap-2">
                      Generar solicitud de cotización
                      <ArrowRight
                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : null}

        {/* 4. Ficha técnica estructurada a ancho completo (estilo especificaciones e-commerce) */}
        <section
          aria-label="Especificaciones técnicas y equivalencias"
          className="mt-14 border-t border-brand-silver/25 pt-10"
        >
          <h2 className="text-lg font-bold tracking-tight text-brand-black sm:text-xl">
            Ficha técnica y respaldo OEM
          </h2>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Bloque A: Tabla limpia de datos */}
            <div className="rounded-3xl border border-brand-silver/25 bg-brand-white p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-secondary">
                Datos del repuesto
              </p>
              <dl className="mt-4 divide-y divide-brand-silver/20 text-xs">
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-brand-black/60">Marca</dt>
                  <dd className="font-bold text-brand-black">{part.brand}</dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-brand-black/60">Código principal</dt>
                  <dd className="font-mono font-bold text-brand-black">
                    {part.code}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-brand-black/60">Categoría</dt>
                  <dd className="font-bold text-brand-black">
                    {part.category}
                  </dd>
                </div>
                {part.determinantVariableName &&
                part.determinantVariableValue ? (
                  <div className="flex justify-between gap-2 py-2.5">
                    <dt className="text-brand-black/60">
                      {part.determinantVariableName}
                    </dt>
                    <dd className="font-bold text-brand-primary">
                      {part.determinantVariableValue}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>

            {/* Bloque B: Códigos alternos y equivalencias */}
            <div className="rounded-3xl border border-brand-silver/25 bg-brand-white p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-secondary">
                Equivalencias OEM
              </p>
              <p className="mt-2 text-xs leading-relaxed text-brand-black/70">
                Referencias cruzadas válidas para identificar esta pieza en
                catálogos de fabricante.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="rounded-lg bg-brand-black px-3 py-1.5 font-mono text-xs font-bold text-brand-white">
                  {part.code}
                </span>
                {part.alternateCodes.map((alt) => (
                  <span
                    key={alt}
                    className="rounded-lg border border-brand-silver/40 bg-brand-silver/10 px-3 py-1.5 font-mono text-xs font-semibold text-brand-black"
                  >
                    {alt}
                  </span>
                ))}
              </div>
            </div>

            {/* Bloque C: Fuente técnica documentada (RN-02) */}
            <div className="rounded-3xl border border-brand-secondary/30 bg-brand-secondary/5 p-5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-brand-secondary">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Fuente técnica citada
              </p>
              <p className="mt-3 text-sm font-bold text-brand-black">
                {part.source.title}
              </p>
              <p className="mt-1 text-xs font-semibold text-brand-secondary">
                {part.source.version} · {part.source.page}
              </p>
              {part.source.excerpt ? (
                <p className="mt-3 rounded-xl bg-brand-white/80 p-3 text-xs italic leading-relaxed text-brand-black/80">
                  «{part.source.excerpt}»
                </p>
              ) : null}
            </div>
          </div>
        </section>

        {/* 5. Repuestos relacionados (toque real de e-commerce) */}
        {relatedParts.length > 0 ? (
          <section
            aria-label="Otros repuestos recomendados"
            className="mt-14 border-t border-brand-silver/25 pt-10"
          >
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold tracking-tight text-brand-black sm:text-xl">
                También te puede interesar
              </h2>
              <Link
                to="/catalogo"
                className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-brand-primary hover:underline"
              >
                Ver catálogo
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              {relatedParts.map((rel) => {
                const relImage =
                  CATEGORY_IMAGES[rel.category] ?? promoElectricalImg
                return (
                  <Link
                    key={rel.publicId}
                    to={`/catalogo/${encodeURIComponent(rel.code)}`}
                    className="group overflow-hidden rounded-3xl border border-brand-silver/30 bg-brand-white shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-primary/45 hover:shadow-lg"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-brand-black">
                      <img
                        src={relImage}
                        alt={rel.name}
                        className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                      />
                      <span className="absolute left-3 top-3 rounded-full bg-brand-black/75 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-white">
                        {rel.category}
                      </span>
                    </div>
                    <div className="space-y-1.5 p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand-secondary">
                        {rel.brand} · {rel.code}
                      </p>
                      <h3 className="line-clamp-2 text-sm font-bold text-brand-black group-hover:text-brand-primary">
                        {rel.name}
                      </h3>
                      <div className="pt-1">
                        <CurrencyAmount
                          priceUsd={rel.priceUsd}
                          exchangeRate={CURRENT_BCV_RATE}
                          size="sm"
                          nullPriceLabel="Precio por confirmar"
                        />
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  )
}
