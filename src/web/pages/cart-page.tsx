import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  DollarSign,
  FileText,
  Lock,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import karsysHeroImg from '../../assets/karsys-hero.jpg'
import promoBrakesImg from '../../assets/promo-brakes.jpg'
import promoClutchImg from '../../assets/promo-clutch.jpg'
import promoElectricalImg from '../../assets/promo-electrical.jpg'
import promoEngineImg from '../../assets/promo-engine.jpg'
import promoSuspensionImg from '../../assets/promo-suspension.jpg'
import { CurrencyAmount } from '../../shared/components/currency-amount'
import {
  BUSINESS_CONTACT,
  CURRENT_BCV_RATE,
  buildWhatsAppUrl,
} from '../../shared/data/mock-business'
import type {
  DeliveryMethod,
  PaymentMethod,
} from '../../shared/types/client-portal'
import type { ExchangeRate } from '../../shared/types/domain'
import {
  generateIdempotencyKey,
  validateReceiptFile,
} from '../../shared/utils/file-validators'
import {
  convertUsdToVes,
  formatDateTimeVe,
  formatDateVe,
  formatUsd,
  formatVes,
  parseDecimal,
} from '../../shared/utils/formatters'
import { useClientSession } from '../context/use-client-session'

const QUOTE_VALIDITY_HOURS = 12
const QUOTE_VALIDITY_MS = QUOTE_VALIDITY_HOURS * 60 * 60 * 1000

interface CartFormErrors {
  deliveryAddress?: string
  receiverName?: string
  paymentReference?: string
  receiptFile?: string
}

interface CartQuoteSnapshot {
  quoteNumber: string
  issuedAt: string
  expiresAt: string
  exchangeRate: ExchangeRate
  items: Array<{
    publicId: string
    code: string
    name: string
    brand: string
    quantity: number
    unitPriceUsd: string
  }>
  totalUsd: string
  totalVes: string
}

const CATEGORY_IMAGES: Record<string, string> = {
  Frenos: promoBrakesImg,
  Filtración: promoEngineImg,
  Motor: promoEngineImg,
  Encendido: promoSuspensionImg,
  Suspensión: promoSuspensionImg,
  Transmisión: promoClutchImg,
}

const PAYMENT_METHOD_OPTIONS: ReadonlyArray<{
  value: PaymentMethod
  label: string
  subtitle: string
  icon: typeof Smartphone
}> = [
  {
    value: 'PAGO_MOVIL',
    label: 'Pago móvil',
    subtitle: 'Bolívares (VES)',
    icon: Smartphone,
  },
  {
    value: 'TRANSFERENCIA',
    label: 'Transferencia',
    subtitle: 'Bancaria',
    icon: Building2,
  },
  {
    value: 'DIVISA_ELECTRONICA',
    label: 'Divisa',
    subtitle: 'Dólares (USD)',
    icon: DollarSign,
  },
]

/**
 * Carrito de compras de Karsys con dos flujos comerciales claros:
 * 1) Acción principal: «Hacer pedido» directo (con reconfirmación si cambia precio o tasa).
 * 2) Acción secundaria: «Cotizar estos repuestos» (vigencia 12 h + conversión a pedido).
 */
export function CartPage() {
  const {
    isAuthenticated,
    cartItems,
    updateCartQuantity,
    removeFromCart,
    placeOrder,
  } = useClientSession()
  const navigate = useNavigate()

  const [panelMode, setPanelMode] = useState<'ORDER' | 'QUOTE'>('ORDER')
  const [liveExchangeRate, setLiveExchangeRate] =
    useState<ExchangeRate>(CURRENT_BCV_RATE)
  const [rateChangeAlert, setRateChangeAlert] = useState<{
    previousTotalVes: string
    confirmed: boolean
  } | null>(null)
  const [cartQuote, setCartQuote] = useState<CartQuoteSnapshot | null>(null)
  const [appliedQuote, setAppliedQuote] = useState<CartQuoteSnapshot | null>(
    null,
  )

  const [deliveryMethod, setDeliveryMethod] =
    useState<DeliveryMethod>('DESPACHO')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [receiverName, setReceiverName] = useState('')
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('PAGO_MOVIL')
  const [paymentReference, setPaymentReference] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<CartFormErrors>({})
  const [submitting, setSubmitting] = useState(false)

  // Clave estable por intento para garantizar idempotencia ante doble clic (RNF-01)
  const idempotencyKeyRef = useRef<string | null>(null)

  const totalUnits = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const totalUsdNum = cartItems.reduce((sum, item) => {
    const unit = item.part.priceUsd ? parseDecimal(item.part.priceUsd) : 0
    return sum + unit * item.quantity
  }, 0)
  const totalUsd = totalUsdNum.toFixed(2)

  // Si hay una cotización vigente aplicada, conserva su tasa y precios congelados
  const activeExchangeRate = appliedQuote
    ? appliedQuote.exchangeRate
    : liveExchangeRate
  const activeTotalUsd = appliedQuote ? appliedQuote.totalUsd : totalUsd
  const activeTotalVes = convertUsdToVes(
    activeTotalUsd,
    activeExchangeRate.rateVesPerUsd,
  )

  const invalidateQuotesOnCartEdit = () => {
    setAppliedQuote(null)
    setCartQuote(null)
    setPanelMode('ORDER')
  }

  const handleQuantityChange = (partPublicId: string, nextQty: number) => {
    invalidateQuotesOnCartEdit()
    updateCartQuantity(partPublicId, nextQty)
  }

  const handleRemoveItem = (partPublicId: string) => {
    invalidateQuotesOnCartEdit()
    removeFromCart(partPublicId)
  }

  const handleGenerateCartQuote = () => {
    const now = Date.now()
    const issuedAt = new Date(now).toISOString()
    const expiresAt = new Date(now + QUOTE_VALIDITY_MS).toISOString()
    const quoteNumber = `COT-2026-${String((now % 8999) + 1000)}`
    const snapshotTotalVes = convertUsdToVes(
      totalUsd,
      liveExchangeRate.rateVesPerUsd,
    )

    const snapshot: CartQuoteSnapshot = {
      quoteNumber,
      issuedAt,
      expiresAt,
      exchangeRate: liveExchangeRate,
      items: cartItems.map(({ part, quantity }) => ({
        publicId: part.publicId,
        code: part.code,
        name: part.name,
        brand: part.brand,
        quantity,
        unitPriceUsd: part.priceUsd ?? '0.00',
      })),
      totalUsd,
      totalVes: snapshotTotalVes,
    }

    setCartQuote(snapshot)
    setPanelMode('QUOTE')
  }

  const handleConvertQuoteToOrder = () => {
    if (!cartQuote) return
    setAppliedQuote(cartQuote)
    setRateChangeAlert(null)
    setPanelMode('ORDER')
  }

  const handleSimulateRateUpdate = () => {
    const previousTotalVes = convertUsdToVes(
      totalUsd,
      liveExchangeRate.rateVesPerUsd,
    )
    const nextRateNum = parseDecimal(liveExchangeRate.rateVesPerUsd) * 1.015
    setLiveExchangeRate({
      ...liveExchangeRate,
      rateVesPerUsd: nextRateNum.toFixed(6),
    })
    setRateChangeAlert({
      previousTotalVes,
      confirmed: false,
    })
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    const validation = validateReceiptFile(file)
    if (!validation.ok) {
      setReceiptFile(null)
      setErrors((prev) => ({ ...prev, receiptFile: validation.message }))
      return
    }
    setReceiptFile(file)
    setErrors((prev) => ({ ...prev, receiptFile: undefined }))
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isAuthenticated) {
      navigate('/iniciar-sesion', { state: { from: '/carrito' } })
      return
    }
    if (submitting) return

    // Si cambió la tasa/precio en pedido directo sin cotización, exige reconfirmación
    if (!appliedQuote && rateChangeAlert && !rateChangeAlert.confirmed) {
      return
    }

    const nextErrors: CartFormErrors = {}
    if (deliveryMethod === 'DESPACHO') {
      if (!deliveryAddress.trim()) {
        nextErrors.deliveryAddress =
          'VAL-001: Ingresa la dirección de entrega para el despacho.'
      }
      if (!receiverName.trim()) {
        nextErrors.receiverName =
          'VAL-001: Ingresa el nombre de la persona receptora.'
      }
    }

    if (!paymentReference.trim()) {
      nextErrors.paymentReference =
        'GC-002: Ingresa el número de referencia del pago electrónico.'
    }

    const fileValidation = validateReceiptFile(receiptFile)
    if (!fileValidation.ok) {
      nextErrors.receiptFile = fileValidation.message
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setErrors({})
    setSubmitting(true)
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = generateIdempotencyKey()
    }

    const result = placeOrder({
      idempotencyKey: idempotencyKeyRef.current,
      deliveryMethod,
      deliveryAddress:
        deliveryMethod === 'DESPACHO' ? deliveryAddress : undefined,
      receiverName: deliveryMethod === 'DESPACHO' ? receiverName : undefined,
      paymentMethod,
      paymentReference,
      receiptFileName: receiptFile?.name ?? 'comprobante.png',
    })

    if (result.ok) {
      idempotencyKeyRef.current = null
      const message = appliedQuote
        ? `${result.message} (Convertido desde cotización ${appliedQuote.quoteNumber})`
        : result.message
      navigate('/mis-pedidos', {
        replace: true,
        state: { orderCreatedMessage: message },
      })
    } else {
      setSubmitting(false)
    }
  }

  const whatsappQuoteUrl = cartQuote
    ? buildWhatsAppUrl(
        `Hola Karsys, comparto mi cotización ${cartQuote.quoteNumber} (${cartQuote.items
          .map((i) => `${i.quantity}x ${i.code}`)
          .join(', ')}) por ${formatUsd(cartQuote.totalUsd)} / ${formatVes(cartQuote.totalVes)} (vigente 12 h).`,
      )
    : ''

  const needsRateReconfirmation =
    !appliedQuote && rateChangeAlert !== null && !rateChangeAlert.confirmed

  return (
    <div className="w-full bg-brand-white text-brand-black">
      {/* 1. Cabecera editorial compacta */}
      <section className="relative w-full overflow-hidden bg-brand-black text-brand-white">
        <img
          src={karsysHeroImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-35"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(105deg, rgb(var(--brand-black-rgb) / 0.94) 0%, rgb(var(--brand-black-rgb) / 0.80) 58%, rgb(var(--brand-primary-rgb) / 0.65) 100%)',
          }}
        />

        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col justify-between gap-5 px-4 pb-16 pt-10 sm:flex-row sm:items-end sm:pb-20 sm:pt-12">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-brand-white/25 px-3 py-1 text-[11px] font-semibold text-brand-white">
              <span
                className="h-2 w-2 rounded-full bg-brand-secondary"
                aria-hidden="true"
              />
              <span>
                Tasa {activeExchangeRate.source}:{' '}
                {formatVes(activeExchangeRate.rateVesPerUsd)} / USD ·{' '}
                {formatDateVe(activeExchangeRate.effectiveDate)}
              </span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-brand-white sm:text-4xl">
              Resumen del pedido
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-brand-white/85">
              Puedes hacer tu pedido directo al total vigente o generar una
              cotización formal de todos los repuestos con vigencia de{' '}
              {QUOTE_VALIDITY_HOURS} horas.
            </p>
          </div>

          <Link
            to="/catalogo"
            className="inline-flex items-center gap-2 self-start rounded-full border border-brand-white/30 bg-brand-white/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-brand-white backdrop-blur-sm transition-colors hover:border-brand-white hover:bg-brand-white hover:text-brand-black sm:self-auto"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Seguir comprando
          </Link>
        </div>
      </section>

      {/* 2. Contenido principal superpuesto */}
      <div className="relative z-20 mx-auto -mt-10 w-full max-w-7xl px-4 pb-28 sm:pb-40">
        {cartItems.length === 0 ? (
          <div className="rounded-3xl border border-brand-silver/30 bg-brand-white p-10 text-center shadow-xl sm:p-14">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-primary/10 text-brand-primary">
              <ShoppingBag className="h-8 w-8" aria-hidden="true" />
            </div>
            <h2 className="mt-5 text-xl font-bold tracking-tight text-brand-black sm:text-2xl">
              Tu carrito de pedido está vacío
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-brand-black/70">
              Explora el catálogo con compatibilidad verificada por vehículo o
              conversa con Kary para encontrar el repuesto exacto.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/catalogo"
                className="group inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-6 py-3 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
              >
                <span className="inline-flex skew-x-12 items-center gap-2">
                  Explorar catálogo
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
              <Link
                to="/asistente"
                className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-secondary px-5 py-3 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-opacity hover:opacity-90"
              >
                <span className="inline-flex skew-x-12 items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Preguntar a Kary
                </span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Columna izquierda: Repuestos + Tarjeta resumen con acciones Hacer pedido / Cotizar */}
            <section className="space-y-4 lg:col-span-5">
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-brand-silver/30 bg-brand-white px-5 py-3.5 shadow-sm">
                <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-brand-black">
                  Repuestos seleccionados ({cartItems.length})
                </h2>
                <span className="rounded-full bg-brand-secondary/10 px-3 py-1 text-[11px] font-bold text-brand-secondary">
                  {totalUnits} {totalUnits === 1 ? 'unidad' : 'unidades'}
                </span>
              </div>

              {cartItems.map(({ part, quantity }) => {
                const categoryImage =
                  CATEGORY_IMAGES[part.category] ?? promoElectricalImg
                return (
                  <article
                    key={part.publicId}
                    className="rounded-3xl border border-brand-silver/30 bg-brand-white p-4 shadow-sm transition-all hover:border-brand-primary/35 hover:shadow-md"
                  >
                    <div className="flex items-start gap-3.5">
                      <Link
                        to={`/catalogo/${encodeURIComponent(part.code)}`}
                        className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-brand-black"
                      >
                        <img
                          src={categoryImage}
                          alt={part.name}
                          className="h-full w-full object-cover object-center"
                        />
                      </Link>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-secondary">
                            {part.brand} · {part.code}
                          </p>
                          <button
                            type="button"
                            aria-label={`Eliminar ${part.code}`}
                            onClick={() => handleRemoveItem(part.publicId)}
                            className="-mr-1 -mt-1 rounded-full p-1.5 text-brand-silver transition-colors hover:bg-brand-primary/10 hover:text-brand-primary"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>

                        <Link
                          to={`/catalogo/${encodeURIComponent(part.code)}`}
                          className="mt-0.5 block text-sm font-bold leading-snug text-brand-black hover:text-brand-primary"
                        >
                          {part.name}
                        </Link>

                        {part.determinantVariableName &&
                        part.determinantVariableValue ? (
                          <span className="mt-2 inline-flex items-center rounded-full bg-brand-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-primary">
                            {part.determinantVariableName}:{' '}
                            {part.determinantVariableValue}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-brand-silver/20 pt-3">
                      <CurrencyAmount
                        priceUsd={part.priceUsd}
                        exchangeRate={activeExchangeRate}
                        size="sm"
                      />

                      <div className="inline-flex items-center gap-1 rounded-full bg-brand-silver/15 p-1">
                        <button
                          type="button"
                          aria-label={`Disminuir cantidad de ${part.code}`}
                          onClick={() =>
                            handleQuantityChange(part.publicId, quantity - 1)
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-white text-brand-black shadow-sm transition-colors hover:bg-brand-primary hover:text-brand-white"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-[28px] text-center text-sm font-bold text-brand-black">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Aumentar cantidad de ${part.code}`}
                          onClick={() =>
                            handleQuantityChange(part.publicId, quantity + 1)
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-white text-brand-black shadow-sm transition-colors hover:bg-brand-primary hover:text-brand-white"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}

              {/* Tarjeta editorial bicolor del total + acciones principales del carrito */}
              <div className="overflow-hidden rounded-3xl border border-brand-silver/30 bg-brand-white shadow-xl">
                <div
                  className="flex items-center justify-between gap-2 px-5 py-3.5 text-brand-white"
                  style={{
                    backgroundImage:
                      'linear-gradient(135deg, var(--brand-primary) 0%, var(--brand-black) 100%)',
                  }}
                >
                  <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em]">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    {appliedQuote
                      ? `Total congelado · ${appliedQuote.quoteNumber}`
                      : 'Total vigente al confirmar'}
                  </span>
                  <span className="rounded-full bg-brand-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                    {totalUnits} {totalUnits === 1 ? 'ud.' : 'uds.'}
                  </span>
                </div>

                <div className="space-y-4 p-5">
                  <CurrencyAmount
                    priceUsd={activeTotalUsd}
                    exchangeRate={activeExchangeRate}
                    showRateDate
                    size="lg"
                  />

                  {/* Acciones del carrito: principal (Hacer pedido) y secundaria (Cotizar estos repuestos) */}
                  <div className="grid grid-cols-1 gap-2.5 px-1 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setPanelMode('ORDER')}
                      className={`inline-flex w-full -skew-x-12 items-center justify-center rounded-md px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                        panelMode === 'ORDER'
                          ? 'bg-brand-primary text-brand-white shadow-sm'
                          : 'border border-brand-primary/40 bg-brand-white text-brand-primary hover:bg-brand-primary/5'
                      }`}
                    >
                      <span className="skew-x-12">Hacer pedido</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleGenerateCartQuote}
                      className={`inline-flex w-full -skew-x-12 items-center justify-center rounded-md px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                        panelMode === 'QUOTE'
                          ? 'bg-brand-secondary text-brand-white shadow-sm'
                          : 'border border-brand-secondary/50 bg-brand-white text-brand-secondary hover:bg-brand-secondary/10'
                      }`}
                    >
                      <span className="inline-flex skew-x-12 items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        Cotizar estos repuestos
                      </span>
                    </button>
                  </div>

                  <p className="flex items-center gap-1.5 border-t border-brand-silver/20 pt-3 text-xs text-brand-black/70">
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-brand-secondary"
                      aria-hidden="true"
                    />
                    Las unidades se reservan al registrar el pedido.
                  </p>

                  {/* Control discreto de demo para probar el aviso de cambio de tasa en pedido directo */}
                  {!appliedQuote && panelMode === 'ORDER' ? (
                    <button
                      type="button"
                      onClick={handleSimulateRateUpdate}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-silver transition-colors hover:text-brand-secondary"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Simular cambio de tasa BCV antes de confirmar
                    </button>
                  ) : null}
                </div>
              </div>
            </section>

            {/* Columna derecha: Cotización multi-repuesto (QUOTE) o Checkout de pedido (ORDER) */}
            {panelMode === 'QUOTE' && cartQuote ? (
              <section
                aria-label="Cotización de repuestos del carrito"
                className="overflow-hidden rounded-3xl border border-brand-secondary/35 bg-brand-white shadow-xl lg:col-span-7"
              >
                <div
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-brand-white"
                  style={{
                    backgroundImage:
                      'linear-gradient(135deg, var(--brand-secondary) 0%, var(--brand-black) 100%)',
                  }}
                >
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-white/80">
                      Cotización de selección completa
                    </p>
                    <h2 className="text-lg font-bold">
                      {cartQuote.quoteNumber}
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-white/15 px-3 py-1 text-xs font-bold">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Vigente {QUOTE_VALIDITY_HOURS} horas
                  </span>
                </div>

                <div className="space-y-5 p-6">
                  {/* Detalle de todos los repuestos cotizados */}
                  <div className="space-y-2.5 rounded-2xl bg-brand-silver/10 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand-black/70">
                      Repuestos incluidos ({cartQuote.items.length})
                    </p>
                    <ul className="divide-y divide-brand-silver/20 text-xs">
                      {cartQuote.items.map((item) => {
                        const lineUsd = (
                          parseDecimal(item.unitPriceUsd) * item.quantity
                        ).toFixed(2)
                        return (
                          <li
                            key={item.publicId}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                          >
                            <div>
                              <span className="mr-1.5 rounded-md bg-brand-white px-2 py-0.5 font-bold text-brand-primary shadow-sm">
                                {item.quantity}x
                              </span>
                              <strong className="text-brand-black">
                                {item.name}
                              </strong>{' '}
                              <span className="text-brand-silver">
                                ({item.brand} · {item.code})
                              </span>
                            </div>
                            <span className="font-bold text-brand-black">
                              {formatUsd(lineUsd)}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </div>

                  {/* Totales, tasa BCV y fecha de vencimiento */}
                  <div className="grid grid-cols-1 gap-4 rounded-2xl border border-brand-silver/25 p-4 sm:grid-cols-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand-silver">
                        Total cotizado
                      </p>
                      <p className="mt-1 text-2xl font-bold text-brand-black">
                        {formatUsd(cartQuote.totalUsd)}
                      </p>
                      <p className="text-xs font-semibold text-brand-secondary">
                        {formatVes(cartQuote.totalVes)}
                      </p>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <p className="text-brand-black/75">
                        <strong className="text-brand-black">
                          Tasa {cartQuote.exchangeRate.source}:
                        </strong>{' '}
                        {formatVes(cartQuote.exchangeRate.rateVesPerUsd)} / USD
                      </p>
                      <p className="text-brand-black/75">
                        <strong className="text-brand-black">Emitida:</strong>{' '}
                        {formatDateTimeVe(cartQuote.issuedAt)}
                      </p>
                      <p className="font-semibold text-brand-primary">
                        <strong>Vence:</strong>{' '}
                        {formatDateTimeVe(cartQuote.expiresAt)}
                      </p>
                    </div>
                  </div>

                  <p className="rounded-2xl bg-brand-secondary/10 px-4 py-3 text-xs leading-relaxed text-brand-black/80">
                    Mientras esta cotización esté vigente ({QUOTE_VALIDITY_HOURS}{' '}
                    horas), se conservan el precio y la tasa BCV mostrados. Las
                    unidades se reservan al registrar el pedido.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 px-1">
                    <button
                      type="button"
                      onClick={handleConvertQuoteToOrder}
                      className="group inline-flex flex-1 -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-6 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-brand-white shadow-md transition-colors hover:bg-brand-primary-hover"
                    >
                      <span className="inline-flex skew-x-12 items-center gap-2">
                        Hacer pedido con esta cotización
                        <ArrowRight
                          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </button>

                    <a
                      href={whatsappQuoteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-brand-secondary/50 px-4 py-2.5 text-xs font-bold text-brand-secondary transition-colors hover:bg-brand-secondary hover:text-brand-white"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      Compartir por WhatsApp
                    </a>
                  </div>
                </div>
              </section>
            ) : (
              /* Formulario moderno de entrega y pago */
              <form
                onSubmit={handleSubmit}
                noValidate
                className="space-y-6 rounded-3xl border border-brand-silver/30 bg-brand-white p-5 shadow-xl sm:p-7 lg:col-span-7"
              >
                {/* Banner de cotización vigente aplicada */}
                {appliedQuote ? (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-secondary/35 bg-brand-secondary/10 px-4 py-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-brand-secondary">
                        Cotización {appliedQuote.quoteNumber} aplicada · Precios
                        y tasa congelados
                      </p>
                      <p className="text-brand-black/75">
                        Vigente hasta {formatDateTimeVe(appliedQuote.expiresAt)}{' '}
                        · Tasa:{' '}
                        {formatVes(appliedQuote.exchangeRate.rateVesPerUsd)} /
                        USD
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAppliedQuote(null)}
                      className="font-bold text-brand-primary hover:underline"
                    >
                      Usar total vigente
                    </button>
                  </div>
                ) : null}

                {/* Paso 1: Modalidad de entrega */}
                <fieldset className="space-y-4">
                  <legend className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.14em] text-brand-black">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-primary text-[11px] font-bold text-brand-white">
                      1
                    </span>
                    Modalidad de entrega
                  </legend>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label
                      className={`group relative flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-all ${
                        deliveryMethod === 'DESPACHO'
                          ? 'border-brand-primary bg-brand-primary/5 ring-2 ring-brand-primary/15'
                          : 'border-brand-silver/35 bg-brand-white hover:border-brand-primary/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="deliveryMethod"
                        value="DESPACHO"
                        checked={deliveryMethod === 'DESPACHO'}
                        onChange={() => setDeliveryMethod('DESPACHO')}
                        className="sr-only"
                      />
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          deliveryMethod === 'DESPACHO'
                            ? 'bg-brand-primary text-brand-white'
                            : 'bg-brand-silver/15 text-brand-black/70'
                        }`}
                      >
                        <Truck className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-brand-black">
                          Despacho a domicilio
                        </span>
                        <span className="mt-0.5 block text-xs text-brand-black/65">
                          Envío coordinado a tu dirección
                        </span>
                      </div>
                      {deliveryMethod === 'DESPACHO' ? (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-primary text-brand-white">
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                      ) : null}
                    </label>

                    <label
                      className={`group relative flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-all ${
                        deliveryMethod === 'RETIRO_TIENDA'
                          ? 'border-brand-primary bg-brand-primary/5 ring-2 ring-brand-primary/15'
                          : 'border-brand-silver/35 bg-brand-white hover:border-brand-primary/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="deliveryMethod"
                        value="RETIRO_TIENDA"
                        checked={deliveryMethod === 'RETIRO_TIENDA'}
                        onChange={() => setDeliveryMethod('RETIRO_TIENDA')}
                        className="sr-only"
                      />
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          deliveryMethod === 'RETIRO_TIENDA'
                            ? 'bg-brand-primary text-brand-white'
                            : 'bg-brand-silver/15 text-brand-black/70'
                        }`}
                      >
                        <Store className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-brand-black">
                          Retiro en tienda
                        </span>
                        <span className="mt-0.5 block text-xs text-brand-black/65">
                          Retira directo en mostrador Karsys
                        </span>
                      </div>
                      {deliveryMethod === 'RETIRO_TIENDA' ? (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-primary text-brand-white">
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                      ) : null}
                    </label>
                  </div>

                  {deliveryMethod === 'DESPACHO' ? (
                    <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="delivery-address"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                        >
                          Dirección de entrega *
                        </label>
                        <input
                          id="delivery-address"
                          type="text"
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="Urbanización, calle, número o punto de referencia"
                          className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-3 text-sm text-brand-black transition-all focus:border-brand-primary focus:bg-brand-white focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                        />
                        {errors.deliveryAddress ? (
                          <p
                            role="alert"
                            className="mt-1.5 text-xs font-medium text-brand-primary"
                          >
                            {errors.deliveryAddress}
                          </p>
                        ) : null}
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="receiver-name"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                        >
                          Nombre del receptor *
                        </label>
                        <input
                          id="receiver-name"
                          type="text"
                          value={receiverName}
                          onChange={(e) => setReceiverName(e.target.value)}
                          placeholder="Persona autorizada para recibir el pedido"
                          className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-3 text-sm text-brand-black transition-all focus:border-brand-primary focus:bg-brand-white focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                        />
                        {errors.receiverName ? (
                          <p
                            role="alert"
                            className="mt-1.5 text-xs font-medium text-brand-primary"
                          >
                            {errors.receiverName}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3 rounded-2xl bg-brand-secondary/10 p-4 text-xs text-brand-black">
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-brand-secondary"
                        aria-hidden="true"
                      />
                      <div className="space-y-0.5">
                        <p className="font-bold text-brand-secondary">
                          Punto de retiro Karsys
                        </p>
                        <p className="text-brand-black/80">
                          {BUSINESS_CONTACT.address}
                        </p>
                        <p className="text-brand-black/65">
                          {BUSINESS_CONTACT.schedule}
                        </p>
                      </div>
                    </div>
                  )}
                </fieldset>

                {/* Paso 2: Reporte de pago y comprobante */}
                <fieldset className="space-y-4 border-t border-brand-silver/25 pt-5">
                  <legend className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.14em] text-brand-black">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-secondary text-[11px] font-bold text-brand-white">
                      2
                    </span>
                    Reporte de pago y comprobante
                  </legend>

                  <div className="space-y-2">
                    <span className="block text-xs font-bold uppercase tracking-wider text-brand-black">
                      Método de pago
                    </span>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {PAYMENT_METHOD_OPTIONS.map((option) => {
                        const Icon = option.icon
                        const isSelected = paymentMethod === option.value
                        return (
                          <button
                            key={option.value}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setPaymentMethod(option.value)}
                            className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                              isSelected
                                ? 'border-brand-secondary bg-brand-secondary/10 ring-2 ring-brand-secondary/20'
                                : 'border-brand-silver/35 bg-brand-white hover:border-brand-secondary/50'
                            }`}
                          >
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                                isSelected
                                  ? 'bg-brand-secondary text-brand-white'
                                  : 'bg-brand-silver/15 text-brand-black/70'
                              }`}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-xs font-bold text-brand-black">
                                {option.label}
                              </span>
                              <span className="block text-[11px] text-brand-black/65">
                                {option.subtitle}
                              </span>
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="payment-reference"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                    >
                      Número de referencia *
                    </label>
                    <input
                      id="payment-reference"
                      type="text"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="Ej. 48291034"
                      className="w-full rounded-2xl border border-brand-silver/40 bg-brand-silver/5 px-4 py-3 text-sm text-brand-black transition-all focus:border-brand-primary focus:bg-brand-white focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                    />
                    {errors.paymentReference ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-brand-primary"
                      >
                        {errors.paymentReference}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="receipt-upload"
                      className="block cursor-pointer"
                    >
                      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black">
                        Comprobante de pago (JPG o PNG, máx. 5 MB) *
                      </span>
                      <div
                        className={`flex items-center gap-3.5 rounded-2xl border-2 border-dashed p-4 transition-all ${
                          receiptFile
                            ? 'border-brand-secondary bg-brand-secondary/5'
                            : 'border-brand-silver/45 bg-brand-silver/5 hover:border-brand-secondary hover:bg-brand-secondary/5'
                        }`}
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            receiptFile
                              ? 'bg-brand-secondary text-brand-white'
                              : 'bg-brand-white text-brand-secondary shadow-sm'
                          }`}
                        >
                          {receiptFile ? (
                            <CheckCircle2
                              className="h-5 w-5"
                              aria-hidden="true"
                            />
                          ) : (
                            <Upload className="h-5 w-5" aria-hidden="true" />
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          {receiptFile ? (
                            <>
                              <p className="truncate text-xs font-bold text-brand-secondary">
                                Archivo válido: {receiptFile.name}
                              </p>
                              <p className="mt-0.5 text-[11px] text-brand-black/65">
                                {Math.max(
                                  1,
                                  Math.round(receiptFile.size / 1024),
                                )}{' '}
                                KB · Haz clic para cambiar archivo
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="text-xs font-bold text-brand-black">
                                Haz clic para adjuntar la captura del pago
                              </p>
                              <p className="mt-0.5 text-[11px] text-brand-black/65">
                                Formatos permitidos: JPG o PNG hasta 5 MB
                              </p>
                            </>
                          )}
                        </div>

                        <span className="hidden shrink-0 rounded-full bg-brand-white px-3 py-1.5 text-[11px] font-bold text-brand-black shadow-sm sm:inline-flex">
                          {receiptFile ? 'Cambiar' : 'Seleccionar'}
                        </span>
                      </div>

                      <input
                        id="receipt-upload"
                        type="file"
                        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                    </label>

                    {errors.receiptFile ? (
                      <p
                        role="alert"
                        className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-brand-primary"
                      >
                        <AlertCircle
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        {errors.receiptFile}
                      </p>
                    ) : null}
                  </div>
                </fieldset>

                {/* Aviso de reconfirmación cuando cambia el precio o la tasa en pedido directo */}
                {needsRateReconfirmation && rateChangeAlert ? (
                  <div
                    role="alert"
                    className="space-y-3 rounded-2xl border border-brand-primary/40 bg-brand-primary/5 p-4 text-xs"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary"
                        aria-hidden="true"
                      />
                      <div className="space-y-1">
                        <p className="font-bold text-brand-primary">
                          El total vigente cambió por actualización de tasa BCV
                        </p>
                        <p className="text-brand-black/80">
                          Anterior: {formatVes(rateChangeAlert.previousTotalVes)}{' '}
                          → <strong>Nuevo total vigente:</strong>{' '}
                          {formatUsd(activeTotalUsd)} /{' '}
                          <strong>{formatVes(activeTotalVes)}</strong> (Tasa{' '}
                          {formatVes(activeExchangeRate.rateVesPerUsd)}).
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setRateChangeAlert((prev) =>
                          prev ? { ...prev, confirmed: true } : null,
                        )
                      }
                      className="rounded-full bg-brand-primary px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-white hover:bg-brand-primary-hover"
                    >
                      Confirmar nuevo total vigente
                    </button>
                  </div>
                ) : null}

                {/* CTA principal estilo deportivo Karsys */}
                <div className="px-1 pt-1">
                  {isAuthenticated ? (
                    <button
                      type="submit"
                      disabled={submitting || needsRateReconfirmation}
                      className="group inline-flex w-full -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-6 py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-brand-white shadow-md transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="inline-flex skew-x-12 items-center gap-2">
                        {submitting
                          ? 'Registrando pedido...'
                          : appliedQuote
                            ? 'Confirmar pedido con cotización'
                            : 'Confirmar pedido'}
                        <ArrowRight
                          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </button>
                  ) : (
                    <div className="space-y-2.5">
                      <Link
                        to="/iniciar-sesion"
                        state={{ from: '/carrito' }}
                        className="group inline-flex w-full -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-6 py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-brand-white shadow-md transition-colors hover:bg-brand-primary-hover"
                      >
                        <span className="inline-flex skew-x-12 items-center gap-2">
                          Iniciar sesión para confirmar pedido
                          <ArrowRight
                            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </span>
                      </Link>
                      <p className="text-center text-xs text-brand-black/65">
                        Tu carrito se conserva intacto al iniciar sesión.
                      </p>
                    </div>
                  )}
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
