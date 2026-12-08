import karsysHeroImg from '../../assets/karsys-hero.jpg'
import karsysSuspensionImg from '../../assets/karsys-suspension.jpg'
import karsysTransmissionImg from '../../assets/karsys-transmission.jpg'
import partAirFilterImg from '../../assets/products/part-air-filter.jpg'
import partFuelFilterImg from '../../assets/products/part-fuel-filter.jpg'
import partHeadlightBulbImg from '../../assets/products/part-headlight-bulb.jpg'
import partMotorOilImg from '../../assets/products/part-motor-oil.jpg'
import partMotorOilShell15w40Img from '../../assets/products/part-motor-oil-shell-15w40.jpg'
import partMotorOilShell20w50Img from '../../assets/products/part-motor-oil-shell-20w50.jpg'
import partOilFilterImg from '../../assets/products/part-oil-filter.jpg'
import partSparkPlugImg from '../../assets/products/part-spark-plug.jpg'
import promoBrakesImg from '../../assets/promo-brakes.jpg'
import promoClutchImg from '../../assets/promo-clutch.jpg'
import promoElectricalImg from '../../assets/promo-electrical.jpg'
import promoEngineImg from '../../assets/promo-engine.jpg'
import promoSuspensionImg from '../../assets/promo-suspension.jpg'

/**
 * Imagen por código OEM específico (para asignar fotos dedicadas por producto).
 */
const OEM_IMAGE_OVERRIDES: Record<string, string> = {
  'HX3-15W40-1L': partMotorOilShell15w40Img,
  'HX3-20W50-1L': partMotorOilShell20w50Img,
}

/**
 * Imagen por subcategoría exacta (`categorySlug`) del catálogo GraphQL.
 */
const SUBCATEGORY_SLUG_IMAGES: Record<string, string> = {
  'frenos/pastillas': promoBrakesImg,
  'frenos/discos': karsysHeroImg,
  'suspension/amortiguadores': karsysSuspensionImg,
  'lubricantes/aceite-de-motor': partMotorOilImg,
  'motor/filtros/filtro-de-aceite': partOilFilterImg,
  'motor/filtros/filtro-de-aire': partAirFilterImg,
  'motor/filtros/filtro-de-combustible': partFuelFilterImg,
  'motor/encendido/bujias': partSparkPlugImg,
  'electrico/bombillos': partHeadlightBulbImg,
}

/**
 * Respaldo por categoría raíz (primer segmento del `slug`).
 */
const ROOT_SLUG_IMAGES: Record<string, string> = {
  frenos: promoBrakesImg,
  motor: promoEngineImg,
  filtracion: partOilFilterImg,
  lubricantes: partMotorOilImg,
  suspension: promoSuspensionImg,
  electrico: partHeadlightBulbImg,
  iluminacion: partHeadlightBulbImg,
  encendido: partSparkPlugImg,
  transmision: promoClutchImg,
}

/**
 * Respaldo por nombre legible de categoría (compatible con ítems en carrito/localStorage).
 */
const CATEGORY_NAME_KEYWORDS: Array<{ match: string; image: string }> = [
  { match: 'pastilla', image: promoBrakesImg },
  { match: 'disco', image: karsysHeroImg },
  { match: 'freno', image: promoBrakesImg },
  { match: 'amortiguador', image: karsysSuspensionImg },
  { match: 'suspensi', image: promoSuspensionImg },
  { match: 'filtro de aceite', image: partOilFilterImg },
  { match: 'filtro de aire', image: partAirFilterImg },
  { match: 'filtro de combustible', image: partFuelFilterImg },
  { match: 'aceite', image: partMotorOilImg },
  { match: 'lubricante', image: partMotorOilImg },
  { match: 'filtro', image: partOilFilterImg },
  { match: 'motor', image: promoEngineImg },
  { match: 'buj', image: partSparkPlugImg },
  { match: 'bombillo', image: partHeadlightBulbImg },
  { match: 'iluminaci', image: partHeadlightBulbImg },
  { match: 'eléctrico', image: partHeadlightBulbImg },
  { match: 'electrico', image: partHeadlightBulbImg },
  { match: 'encendido', image: partSparkPlugImg },
  { match: 'embrague', image: promoClutchImg },
  { match: 'transmisi', image: karsysTransmissionImg },
]

export interface PartImageInput {
  code?: string
  category?: string
  categorySlug?: string
}

/**
 * Resuelve la imagen más apropiada para un repuesto en el catálogo y ficha de detalle
 * priorizando: código OEM -> subcategoría (`categorySlug`) -> categoría raíz -> palabra clave.
 */
export function resolvePartImage(part: PartImageInput): string {
  const normalizedCode = part.code?.trim().toUpperCase()
  if (normalizedCode && OEM_IMAGE_OVERRIDES[normalizedCode]) {
    return OEM_IMAGE_OVERRIDES[normalizedCode]
  }

  const normalizedSlug = part.categorySlug?.trim().toLowerCase()
  if (normalizedSlug) {
    if (SUBCATEGORY_SLUG_IMAGES[normalizedSlug]) {
      return SUBCATEGORY_SLUG_IMAGES[normalizedSlug]
    }
    const rootSlug = normalizedSlug.split('/')[0]
    if (rootSlug && ROOT_SLUG_IMAGES[rootSlug]) {
      return ROOT_SLUG_IMAGES[rootSlug]
    }
  }

  const normalizedCategory = part.category?.trim().toLowerCase() ?? ''
  for (const entry of CATEGORY_NAME_KEYWORDS) {
    if (normalizedCategory.includes(entry.match)) {
      return entry.image
    }
  }

  return promoElectricalImg
}
