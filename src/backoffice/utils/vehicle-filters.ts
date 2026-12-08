import type { CatalogProduct } from '../types/operations'

const KNOWN_MAKES = new Set([
  'toyota',
  'chevrolet',
  'ford',
  'hyundai',
  'kia',
  'renault',
  'nissan',
  'honda',
  'mazda',
  'chrysler',
  'jeep',
  'mitsubishi',
  'suzuki',
])

/**
 * Extrae opciones únicas de vehículo (Marca + Modelo) desde `compatibleVehicles`.
 */
export function extractVehicleOptions(
  products: ReadonlyArray<CatalogProduct>,
): string[] {
  const vehicles = new Set<string>()
  for (const product of products) {
    const raw = product.compatibleVehicles
    if (!raw || raw.toLowerCase().includes('por asignar')) {
      continue
    }
    const segments = raw.split(',').map((s) => s.trim())
    for (const seg of segments) {
      const words = seg.split(/\s+/)
      const firstWord = words[0]?.toLowerCase() ?? ''
      if (!KNOWN_MAKES.has(firstWord)) {
        continue
      }
      const make = words[0]
      const rest = seg.slice(make.length).trim()
      const slashParts = rest.split('/').map((p) => p.trim())
      for (const part of slashParts) {
        const modelToken = part
          .replace(/\b\d\.\dL\b/gi, '')
          .replace(/\b\d{4}(-\d{4})?\b/g, '')
          .trim()
          .split(/\s+/)[0]
        if (
          modelToken &&
          modelToken.length > 1 &&
          !/^\d/.test(modelToken) &&
          !KNOWN_MAKES.has(modelToken.toLowerCase())
        ) {
          vehicles.add(`${make} ${modelToken}`)
        }
      }
    }
  }
  return Array.from(vehicles).sort((a, b) => a.localeCompare(b, 'es'))
}

/**
 * Extrae opciones únicas de motorización (ej. 1.6L, 1.8L, 2.0L, 4.0L) desde el catálogo.
 */
export function extractEngineOptions(
  products: ReadonlyArray<CatalogProduct>,
): string[] {
  const engines = new Set<string>()
  const regex = /\b\d\.\dL\b/gi
  for (const product of products) {
    const combined = `${product.compatibleVehicles} ${product.determinantVariableValue ?? ''}`
    const matches = combined.match(regex)
    if (matches) {
      for (const match of matches) {
        engines.add(match.toUpperCase())
      }
    }
  }
  return Array.from(engines).sort((a, b) => a.localeCompare(b, 'es'))
}

/**
 * Extrae motorizaciones compatibles con el vehículo seleccionado en cascada.
 */
export function extractEngineOptionsForVehicle(
  products: ReadonlyArray<CatalogProduct>,
  selectedVehicle: string,
): string[] {
  if (selectedVehicle === 'ALL') {
    return extractEngineOptions(products)
  }
  const vehicleMatchedProducts = products.filter((p) =>
    matchesVehicleAndEngine(p, selectedVehicle, 'ALL'),
  )
  return extractEngineOptions(vehicleMatchedProducts)
}

/**
 * Evalúa si un producto coincide con los filtros de vehículo y motorización seleccionados.
 */
export function matchesVehicleAndEngine(
  product: CatalogProduct,
  selectedVehicle: string,
  selectedEngine: string,
): boolean {
  const hasVehicleOrEngineFilter =
    selectedVehicle !== 'ALL' || selectedEngine !== 'ALL'
  if (hasVehicleOrEngineFilter) {
    if (product.compatibilityScope === 'pending') {
      return false
    }
    if (product.compatibilityScope === 'universal') {
      return true
    }
  }
  if (selectedVehicle !== 'ALL') {
    const [make, model] = selectedVehicle.toLowerCase().split(' ')
    const text = product.compatibleVehicles.toLowerCase()
    if (!text.includes(make) || (model && !text.includes(model))) {
      return false
    }
  }
  if (selectedEngine !== 'ALL') {
    const text = `${product.compatibleVehicles} ${product.determinantVariableValue ?? ''}`.toUpperCase()
    if (!text.includes(selectedEngine.toUpperCase())) {
      return false
    }
  }
  return true
}

/**
 * Infiere la categoría operativa de un repuesto priorizando `product.category`.
 */
export function inferProductCategory(product: CatalogProduct): string {
  if (product.category?.trim()) {
    return product.category.trim()
  }
  const code = product.sku.toUpperCase()
  const name = product.name.toLowerCase()
  if (code.startsWith('FRN-') || name.includes('freno') || name.includes('pastilla')) {
    return 'Frenos'
  }
  if (code.startsWith('FLT-') || name.includes('filtro')) {
    return 'Filtros'
  }
  if (code.startsWith('SUS-') || name.includes('amortiguador') || name.includes('meseta')) {
    return 'Suspensión'
  }
  if (code.startsWith('ENC-') || name.includes('buj') || name.includes('bobina')) {
    return 'Encendido'
  }
  if (code.startsWith('MOT-') || name.includes('correa') || name.includes('empacadura') || name.includes('pistón')) {
    return 'Motor'
  }
  if (code.startsWith('REF-') || name.includes('radiador') || name.includes('termostato') || name.includes('electroventilador')) {
    return 'Refrigeración'
  }
  if (code.startsWith('TRN-') || name.includes('embrague') || name.includes('rollinera') || name.includes('cruceta')) {
    return 'Transmisión'
  }
  if (code.startsWith('ELC-') || name.includes('alternador') || name.includes('arranque') || name.includes('sensor')) {
    return 'Electricidad'
  }
  return 'Otros'
}

/**
 * Extrae categorías únicas ordenadas alfabéticamente desde el catálogo.
 */
export function extractCategoryOptions(
  products: ReadonlyArray<CatalogProduct>,
): string[] {
  const categories = new Set<string>()
  for (const product of products) {
    categories.add(inferProductCategory(product))
  }
  return Array.from(categories).sort((a, b) => a.localeCompare(b, 'es'))
}

/**
 * Evalúa si un producto pertenece a la categoría seleccionada.
 */
export function matchesCategoryFilter(
  product: CatalogProduct,
  selectedCategory: string,
): boolean {
  if (selectedCategory === 'ALL') {
    return true
  }
  return inferProductCategory(product) === selectedCategory
}
