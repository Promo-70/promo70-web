import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  DollarSign,
  Lock,
  MapPin,
  Minus,
  Plus,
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
} from '../../shared/data/mock-business'
import type {
  DeliveryMethod,
  PaymentMethod,
} from '../../shared/types/client-portal'
import {
  generateIdempotencyKey,
  validateReceiptFile,
} from '../../shared/utils/file-validators'
import {
  formatDateVe,
  formatVes,
  parseDecimal,
} from '../../shared/utils/formatters'
import { useClientSession } from '../context/use-client-session'

interface CartFormErrors {
  deliveryAddress?: string
  receiverName?: string
  paymentReference?: string
  receiptFile?: string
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
 * Resumen de pedido en línea con diseño editorial Karsys, tarjetas modernas de entrega/pago,
 * adjunto de comprobante y protección contra doble clic con UUIDv7 (UI-WEB-004, UT-WEB-001, UT-WEB-004).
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
      navigate('/mis-pedidos', {
        replace: true,
        state: { orderCreatedMessage: result.message },
      })
    } else {
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full bg-brand-white text-brand-black">
      {/* 1. Cabecera editorial compacta de alto impacto */}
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
                Tasa {CURRENT_BCV_RATE.source}:{' '}
                {formatVes(CURRENT_BCV_RATE.rateVesPerUsd)} / USD ·{' '}
                {formatDateVe(CURRENT_BCV_RATE.effectiveDate)}
              </span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-brand-white sm:text-4xl">
              Resumen del pedido
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-brand-white/85">
              Al confirmar, las unidades quedan reservadas con precios y tasa
              BCV congelados mientras administración verifica tu comprobante.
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
            {/* Columna izquierda: Repuestos + tarjeta bicolor de total congelado */}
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
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-brand-black">
                        <img
                          src={categoryImage}
                          alt={part.name}
                          className="h-full w-full object-cover object-center"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-secondary">
                            {part.brand} · {part.code}
                          </p>
                          <button
                            type="button"
                            aria-label={`Eliminar ${part.code}`}
                            onClick={() => removeFromCart(part.publicId)}
                            className="-mr-1 -mt-1 rounded-full p-1.5 text-brand-silver transition-colors hover:bg-brand-primary/10 hover:text-brand-primary"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>

                        <h3 className="mt-0.5 text-sm font-bold leading-snug text-brand-black">
                          {part.name}
                        </h3>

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
                        exchangeRate={CURRENT_BCV_RATE}
                        size="sm"
                      />

                      <div className="inline-flex items-center gap-1 rounded-full bg-brand-silver/15 p-1">
                        <button
                          type="button"
                          aria-label={`Disminuir cantidad de ${part.code}`}
                          onClick={() =>
                            updateCartQuantity(part.publicId, quantity - 1)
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
                            updateCartQuantity(part.publicId, quantity + 1)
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

              {/* Tarjeta editorial bicolor del total congelado */}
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
                    Total congelado al confirmar
                  </span>
                  <span className="rounded-full bg-brand-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                    {totalUnits} {totalUnits === 1 ? 'ud.' : 'uds.'}
                  </span>
                </div>

                <div className="space-y-3 p-5">
                  <CurrencyAmount
                    priceUsd={totalUsd}
                    exchangeRate={CURRENT_BCV_RATE}
                    showRateDate
                    size="lg"
                  />
                  <p className="flex items-center gap-1.5 border-t border-brand-silver/20 pt-3 text-xs text-brand-black/70">
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-brand-secondary"
                      aria-hidden="true"
                    />
                    Reserva inmediata de unidades · Tasa BCV fijada al confirmar
                  </p>
                </div>
              </div>
            </section>

            {/* Columna derecha: Formulario moderno de entrega y pago */}
            <form
              onSubmit={handleSubmit}
              noValidate
              className="space-y-6 rounded-3xl border border-brand-silver/30 bg-brand-white p-5 shadow-xl sm:p-7 lg:col-span-7"
            >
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
                              {Math.max(1, Math.round(receiptFile.size / 1024))}{' '}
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

              {/* CTA principal estilo deportivo Karsys */}
              <div className="px-1 pt-1">
                {isAuthenticated ? (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="group inline-flex w-full -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-6 py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-brand-white shadow-md transition-colors hover:bg-brand-primary-hover disabled:opacity-50"
                  >
                    <span className="inline-flex skew-x-12 items-center gap-2">
                      {submitting ? 'Registrando pedido...' : 'Confirmar pedido'}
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
          </div>
        )}
      </div>
    </div>
  )
}
