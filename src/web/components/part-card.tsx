import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  FileText,
  ShoppingCart,
  Tag,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import promoBrakesImg from '../../assets/promo-brakes.jpg'
import promoClutchImg from '../../assets/promo-clutch.jpg'
import promoElectricalImg from '../../assets/promo-electrical.jpg'
import promoEngineImg from '../../assets/promo-engine.jpg'
import promoSuspensionImg from '../../assets/promo-suspension.jpg'
import { AvailabilityBadge } from '../../shared/components/availability-badge'
import { CurrencyAmount } from '../../shared/components/currency-amount'
import { CURRENT_BCV_RATE } from '../../shared/data/mock-business'
import {
  isPromotionActive,
  type CatalogPart,
} from '../../shared/data/mock-catalog'

interface PartCardProps {
  part: CatalogPart
  onAddToCart: (part: CatalogPart) => void
}

const CATEGORY_IMAGES: Record<string, string> = {
  Frenos: promoBrakesImg,
  Filtración: promoEngineImg,
  Motor: promoEngineImg,
  Encendido: promoSuspensionImg,
  Suspensión: promoSuspensionImg,
  Transmisión: promoClutchImg,
}

/**
 * Ficha compacta de repuesto en catálogo: prioriza foto, nombre, código,
 * variable determinante (RN-01), fuente citada (RN-02) y precio USD/VES (RN-04).
 */
export function PartCard({ part, onAddToCart }: PartCardProps) {
  const [justAdded, setJustAdded] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const promoActive = isPromotionActive(part)
  const canAddToCart = part.priceUsd !== null && part.availability !== 'AGOTADO'
  const categoryImage = CATEGORY_IMAGES[part.category] ?? promoElectricalImg

  const handleAdd = () => {
    if (!canAddToCart) return
    onAddToCart(part)
    setJustAdded(true)
    window.setTimeout(() => setJustAdded(false), 1500)
  }

  const detailPath = `/catalogo/${encodeURIComponent(part.code)}`
  const quotePath = `${detailPath}?cotizar=1`

  return (
    <article className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-brand-silver/35 bg-brand-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-primary/50 hover:shadow-xl">
      <div>
        {/* Cabecera fotográfica compacta enlazada a la ficha del repuesto */}
        <Link
          to={detailPath}
          aria-label={`Ver ficha de ${part.name}`}
          className="relative block aspect-[16/9] w-full overflow-hidden bg-brand-black"
        >
          <img
            src={categoryImage}
            alt={`${part.category} — ${part.name}`}
            className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(to top, rgb(var(--brand-black-rgb) / 0.78) 0%, transparent 55%, rgb(var(--brand-black-rgb) / 0.35) 100%)',
            }}
          />

          {/* Insignias superiores */}
          <div className="absolute inset-x-3 top-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-white shadow-sm"
                style={{
                  backgroundColor: 'rgb(var(--brand-black-rgb) / 0.8)',
                }}
              >
                {part.category}
              </span>
              {promoActive && part.promotionDiscountPercent ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-brand-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-white shadow-sm">
                  <Tag className="h-3 w-3" aria-hidden="true" />
                  {part.promotionDiscountPercent}% OFF
                </span>
              ) : null}
            </div>
            <div className="rounded-full bg-brand-white shadow-sm">
              <AvailabilityBadge status={part.availability} />
            </div>
          </div>

          {/* Marca y código OEM sobre la base */}
          <div className="absolute inset-x-3.5 bottom-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-white">
              {part.brand} · {part.code}
            </p>
          </div>
        </Link>

        {/* Cuerpo breve con lo esencial */}
        <div className="space-y-2.5 p-4">
          <Link to={detailPath} className="block">
            <h3 className="text-sm font-bold leading-snug text-brand-black transition-colors group-hover:text-brand-primary sm:text-base">
              {part.name}
            </h3>
          </Link>

          {/* Variable técnica determinante (RN-01) compacta en una pastilla */}
          {part.determinantVariableName && part.determinantVariableValue ? (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-brand-primary"
                style={{
                  backgroundColor: 'rgb(var(--brand-primary-rgb) / 0.08)',
                }}
              >
                <span className="uppercase tracking-wider">
                  {part.determinantVariableName}:
                </span>
                <strong className="text-brand-black">
                  {part.determinantVariableValue}
                </strong>
              </span>
            </div>
          ) : null}

          {/* Fuente técnica en una línea + desplegable opcional de ficha */}
          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-brand-black/70">
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
              <BookOpen
                className="h-3.5 w-3.5 shrink-0 text-brand-secondary"
                aria-hidden="true"
              />
              <span className="truncate">{part.source.title}</span>
            </span>
            <div className="flex shrink-0 items-center gap-2.5">
              <Link
                to={detailPath}
                className="inline-flex items-center gap-0.5 font-bold text-brand-primary hover:underline"
              >
                <span>Ver ficha</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => setShowDetails((prev) => !prev)}
                aria-expanded={showDetails}
                className="inline-flex shrink-0 items-center gap-0.5 font-bold text-brand-secondary hover:underline"
              >
                <span>{showDetails ? 'Menos' : 'Detalles'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    showDetails ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {showDetails ? (
            <div
              className="space-y-1.5 rounded-xl border border-brand-silver/30 p-3 text-[11px] leading-relaxed text-brand-black/80"
              style={{
                backgroundColor: 'rgb(var(--brand-silver-rgb) / 0.12)',
              }}
            >
              <p>{part.description}</p>
              {part.alternateCodes.length > 0 ? (
                <p>
                  <strong className="text-brand-black">Equivalencias:</strong>{' '}
                  <span className="font-mono">
                    {part.alternateCodes.join(', ')}
                  </span>
                </p>
              ) : null}
              <p>
                <strong className="text-brand-black">Fuente:</strong>{' '}
                {part.source.title} ({part.source.version}, {part.source.page})
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {/* Pie compacto: precio USD/VES + acción */}
      <div className="mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-brand-silver/25 py-3.5">
        <CurrencyAmount
          priceUsd={part.priceUsd}
          exchangeRate={CURRENT_BCV_RATE}
          showRateDate={false}
          nullPriceLabel="Precio por confirmar"
        />

        {part.priceUsd === null ? (
          <Link
            to={quotePath}
            className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-secondary px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-brand-white shadow-sm transition-opacity hover:opacity-90"
          >
            <span className="inline-flex skew-x-12 items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Solicitar cotización
            </span>
          </Link>
        ) : (
          <button
            type="button"
            disabled={!canAddToCart}
            onClick={handleAdd}
            className={`inline-flex -skew-x-12 items-center justify-center rounded-md px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider transition-colors ${
              canAddToCart
                ? 'bg-brand-primary text-brand-white shadow-sm hover:bg-brand-primary-hover'
                : 'cursor-not-allowed bg-brand-silver text-brand-white opacity-60'
            }`}
          >
            <span className="inline-flex skew-x-12 items-center gap-1.5">
              {justAdded ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Agregado
                </>
              ) : (
                <>
                  <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                  {part.availability === 'AGOTADO' ? 'Agotado' : 'Agregar'}
                </>
              )}
            </span>
          </button>
        )}
      </div>
    </article>
  )
}
