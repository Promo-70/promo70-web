import type { PublicPart } from '../types/domain'

/**
 * Definición de vehículo en el catálogo público con posibles variantes técnicas (RN-01).
 */
export interface CatalogVehicleSpec {
  id: string
  brand: string
  model: string
  year: number
  determinantVariableName?: string
  variants: string[]
}

/**
 * Repuesto del catálogo público con compatibilidades por vehículo/variante.
 * Cumple RN-19: nunca incluye costo de compra, margen, ubicación física ni reservas.
 */
export interface CatalogPart extends PublicPart {
  description: string
  compatibleVehicles: Array<{
    vehicleId: string
    variant?: string
  }>
  promotionValidFrom?: string
  promotionValidUntil?: string
}

/**
 * Vehículos sintéticos de prueba (alineados con UI-WEB-001 y UT-WEB-003).
 */
export const MOCK_VEHICLES: CatalogVehicleSpec[] = [
  {
    id: 'veh-toyota-corolla-2015',
    brand: 'Toyota',
    model: 'Corolla',
    year: 2015,
    determinantVariableName: 'Motorización',
    variants: ['1.6L', '2.0L'],
  },
  {
    id: 'veh-ford-fiesta-2014',
    brand: 'Ford',
    model: 'Fiesta',
    year: 2014,
    determinantVariableName: 'Transmisión',
    variants: ['Sincrónica', 'Automática PowerShift'],
  },
  {
    id: 'veh-chevrolet-aveo-2012',
    brand: 'Chevrolet',
    model: 'Aveo',
    year: 2012,
    variants: ['1.6L'],
  },
]

/**
 * Catálogo sintético de repuestos públicos con fuentes técnicas documentadas (RN-02).
 */
export const MOCK_CATALOG_PARTS: CatalogPart[] = [
  {
    publicId: '019378b0-0001-7000-8000-000000000101',
    code: 'TY-PF-1601',
    alternateCodes: ['04465-02220', 'D1210-8330'],
    name: 'Juego de pastillas de freno delanteras cerámicas',
    description:
      'Pastillas cerámicas de bajo polvo con lámina antirruido para eje delantero.',
    brand: 'Akebono',
    category: 'Frenos',
    availability: 'DISPONIBLE',
    priceUsd: '28.50',
    promotionDiscountPercent: 15,
    promotionValidFrom: '2026-11-20T00:00:00Z',
    promotionValidUntil: '2026-12-15T23:59:59Z',
    determinantVariableName: 'Motorización',
    determinantVariableValue: '1.6L',
    source: {
      title: 'Catálogo Oficial Akebono Latinoamérica',
      version: 'v2026.1',
      page: 'p. 42',
      excerpt: 'Toyota Corolla 2014-2017 1.6L — Eje delantero disco 255 mm.',
    },
    compatibleVehicles: [
      { vehicleId: 'veh-toyota-corolla-2015', variant: '1.6L' },
    ],
  },
  {
    publicId: '019378b0-0002-7000-8000-000000000102',
    code: 'TY-FA-1602',
    alternateCodes: ['90915-YZZF2', 'PH4967'],
    name: 'Filtro de aceite sellado',
    description:
      'Elemento filtrante sintético con válvula antirretorno de silicona.',
    brand: 'Denso',
    category: 'Filtración',
    availability: 'DISPONIBLE',
    priceUsd: '8.75',
    determinantVariableName: 'Motorización',
    determinantVariableValue: '1.6L',
    source: {
      title: 'Manual de Aplicaciones Denso',
      version: 'v2025.4',
      page: 'p. 118',
      excerpt: 'Compatible con motores Toyota 1ZR-FE 1.6L.',
    },
    compatibleVehicles: [
      { vehicleId: 'veh-toyota-corolla-2015', variant: '1.6L' },
    ],
  },
  {
    publicId: '019378b0-0003-7000-8000-000000000103',
    code: 'TY-PF-2001',
    alternateCodes: ['04465-02390', 'D1354-8463'],
    name: 'Juego de pastillas de freno delanteras reforzadas',
    description:
      'Compuesto semimetálico para discos ventilados de mayor diámetro (275 mm).',
    brand: 'Brembo',
    category: 'Frenos',
    availability: 'DISPONIBLE',
    priceUsd: '36.00',
    determinantVariableName: 'Motorización',
    determinantVariableValue: '2.0L',
    source: {
      title: 'Catálogo Técnico Brembo Aftermarket',
      version: 'v2026.2',
      page: 'p. 89',
      excerpt: 'Toyota Corolla 2015-2018 2.0L — Disco delantero 275 mm.',
    },
    compatibleVehicles: [
      { vehicleId: 'veh-toyota-corolla-2015', variant: '2.0L' },
    ],
  },
  {
    publicId: '019378b0-0004-7000-8000-000000000104',
    code: 'TY-BO-2004',
    alternateCodes: ['90919-02258'],
    name: 'Bobina de encendido lápiz (importación especial)',
    description:
      'Bobina individual de alta tensión para motor 2.0L. Precio sujeto a cotización vigente.',
    brand: 'Denso',
    category: 'Encendido',
    availability: 'POCAS_UNIDADES',
    priceUsd: null,
    determinantVariableName: 'Motorización',
    determinantVariableValue: '2.0L',
    source: {
      title: 'Catálogo Encendido Denso',
      version: 'v2026.1',
      page: 'p. 204',
      excerpt: 'Aplicación directa Toyota Corolla 2.0L 3ZR-FE.',
    },
    compatibleVehicles: [
      { vehicleId: 'veh-toyota-corolla-2015', variant: '2.0L' },
    ],
  },
  {
    publicId: '019378b0-0005-7000-8000-000000000105',
    code: 'FD-EM-1401',
    alternateCodes: ['AE8Z-7540-A', '622-3150-09'],
    name: 'Kit de embrague completo (disco, plato y collarín)',
    description: 'Kit OEM para caja sincrónica de 5 velocidades.',
    brand: 'LuK',
    category: 'Transmisión',
    availability: 'DISPONIBLE',
    priceUsd: '142.00',
    promotionDiscountPercent: 10,
    promotionValidFrom: '2026-11-15T00:00:00Z',
    promotionValidUntil: '2026-12-10T23:59:59Z',
    determinantVariableName: 'Transmisión',
    determinantVariableValue: 'Sincrónica',
    source: {
      title: 'Catálogo Schaeffler LuK',
      version: 'v2025.3',
      page: 'p. 67',
      excerpt: 'Ford Fiesta 2011-2016 transmisión manual IB5.',
    },
    compatibleVehicles: [
      { vehicleId: 'veh-ford-fiesta-2014', variant: 'Sincrónica' },
    ],
  },
  {
    publicId: '019378b0-0006-7000-8000-000000000106',
    code: 'FD-AC-1402',
    alternateCodes: ['AE8Z-7C604-A'],
    name: 'Actuador de embrague PowerShift',
    description: 'Actuador electromecánico para transmisión doble embrague.',
    brand: 'Motorcraft',
    category: 'Transmisión',
    availability: 'POCAS_UNIDADES',
    priceUsd: '195.00',
    determinantVariableName: 'Transmisión',
    determinantVariableValue: 'Automática PowerShift',
    source: {
      title: 'Boletín Técnico Ford Motorcraft',
      version: 'v2025.2',
      page: 'p. 14',
      excerpt: 'Ford Fiesta 2012-2017 caja DPS6 PowerShift.',
    },
    compatibleVehicles: [
      { vehicleId: 'veh-ford-fiesta-2014', variant: 'Automática PowerShift' },
    ],
  },
  {
    publicId: '019378b0-0007-7000-8000-000000000107',
    code: 'CH-CT-1201',
    alternateCodes: ['96814098', 'CT887K1'],
    name: 'Kit de correa de tiempo con tensor y polea',
    description: 'Correa dentada reforzada en HNBR + tensor metálico.',
    brand: 'Gates',
    category: 'Motor',
    availability: 'DISPONIBLE',
    priceUsd: '64.00',
    promotionDiscountPercent: 20,
    promotionValidFrom: '2026-09-01T00:00:00Z',
    promotionValidUntil: '2026-10-01T23:59:59Z', // Promoción vencida (no debe mostrarse, IT-SC-003)
    determinantVariableName: 'Motorización',
    determinantVariableValue: '1.6L',
    source: {
      title: 'Catálogo Distribución Gates',
      version: 'v2026.1',
      page: 'p. 53',
      excerpt: 'Chevrolet Aveo 2005-2014 motor 1.6L DOHC.',
    },
    compatibleVehicles: [
      { vehicleId: 'veh-chevrolet-aveo-2012', variant: '1.6L' },
    ],
  },
  {
    publicId: '019378b0-0008-7000-8000-000000000108',
    code: 'CH-AM-1202',
    alternateCodes: ['96535011', '333417'],
    name: 'Amortiguador delantero derecho a gas',
    description: 'Amortiguador presurizado de doble tubo.',
    brand: 'KYB',
    category: 'Suspensión',
    availability: 'AGOTADO',
    priceUsd: '48.00',
    source: {
      title: 'Catálogo Suspensión KYB',
      version: 'v2025.4',
      page: 'p. 95',
      excerpt: 'Chevrolet Aveo 2008-2014 eje delantero derecho.',
    },
    compatibleVehicles: [
      { vehicleId: 'veh-chevrolet-aveo-2012', variant: '1.6L' },
    ],
  },
]

/**
 * Normaliza códigos de repuesto eliminando espacios y guiones para búsqueda flexible.
 */
export function normalizeCode(value: string): string {
  return value.trim().toUpperCase().replace(/[\s-]+/g, '')
}

/**
 * Determina si una promoción está activa para la fecha de referencia (RN-16, IT-SC-003).
 */
export function isPromotionActive(
  part: CatalogPart,
  referenceDate: Date = new Date('2026-11-29T12:00:00Z'),
): boolean {
  if (
    !part.promotionDiscountPercent ||
    !part.promotionValidFrom ||
    !part.promotionValidUntil
  ) {
    return false
  }
  const from = new Date(part.promotionValidFrom).getTime()
  const until = new Date(part.promotionValidUntil).getTime()
  const now = referenceDate.getTime()
  return now >= from && now <= until
}
