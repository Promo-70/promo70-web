/**
 * Etiquetas en español para módulos, acciones y entidades de permisos.
 * El código permanece en inglés y la interfaz muestra solo textos en español.
 */

const MODULE_LABELS: Record<string, string> = {
  aftersales: 'Postventa y garantías',
  assistant: 'Asistente inteligente',
  audit: 'Auditoría',
  billing: 'Facturación',
  cashclosing: 'Cierre de caja',
  catalog: 'Catálogo',
  credit: 'Crédito',
  customers: 'Clientes',
  finance: 'Finanzas',
  hr: 'Recursos humanos',
  imports: 'Importaciones',
  inventory: 'Inventario',
  orders: 'Pedidos y despachos',
  partners: 'Clientes y proveedores',
  payments: 'Pagos',
  pos: 'Punto de venta',
  pricing: 'Precios y tasas',
  procedures: 'Procedimientos',
  promotions: 'Promociones',
  purchasing: 'Compras',
  rbac: 'Roles y permisos',
  reports: 'Reportes',
  sales: 'Ventas',
  security: 'Seguridad y sistema',
  sync: 'Sincronización',
  vehicles: 'Vehículos',
  warranty: 'Garantías',
  general: 'General',
}

const ACTION_LABELS: Record<string, string> = {
  read: 'Ver',
  create: 'Crear',
  update: 'Editar',
  delete: 'Eliminar',
  approve: 'Aprobar',
  reject: 'Rechazar',
  cancel: 'Cancelar',
  confirm: 'Confirmar',
  verify: 'Verificar',
  upload: 'Subir',
  publish: 'Publicar',
  manage: 'Administrar',
  evaluate: 'Evaluar',
  receive: 'Recibir',
  resolve: 'Resolver',
  close: 'Cerrar',
  authorize: 'Autorizar',
  register: 'Registrar',
  record: 'Registrar',
  review: 'Revisar',
  submit: 'Enviar',
  extract: 'Extraer datos de',
  override: 'Superar límite de',
}

const ENTITY_LABELS: Record<string, string> = {
  assistantQuery: 'consultas al asistente',
  controlQuery: 'consultas de control',
  controlQueryRun: 'ejecuciones de control',
  knowledgeChunk: 'fragmentos de conocimiento',
  invoice: 'facturas',
  invoiceLine: 'líneas de factura',
  payment: 'pagos',
  paymentPartial: 'abonos de pago',
  categoryUnitMeasure: 'unidades por categoría',
  manufacturer: 'fabricantes',
  product: 'productos',
  productAlternateCode: 'códigos alternos de producto',
  productCategory: 'categorías de producto',
  productCompatibility: 'compatibilidades de producto',
  productEquivalence: 'equivalencias de producto',
  technicalSource: 'fuentes técnicas',
  unitMeasure: 'unidades de medida',
  currency: 'monedas',
  paymentMethod: 'métodos de pago',
  paymentTerm: 'condiciones de pago',
  paymentTermLine: 'tramos de condición de pago',
  rate: 'tasas de cambio',
  tax: 'impuestos',
  procedureDocument: 'documentos de procedimiento',
  procedureRoleAccess: 'accesos a procedimientos por rol',
  supervisedPractice: 'prácticas supervisadas',
  lot: 'lotes',
  reasonStockMove: 'motivos de movimiento',
  repositionRule: 'reglas de reposición',
  stockLayer: 'capas de costo de inventario',
  stockLocation: 'ubicaciones de almacén',
  stockMove: 'movimientos de inventario',
  stockMoveLine: 'líneas de movimiento',
  stockPicking: 'documentos de almacén',
  stockQuant: 'existencias',
  stockReservation: 'reservas de inventario',
  warehouse: 'almacenes',
  partner: 'clientes y proveedores',
  pos: 'puntos de venta',
  posSession: 'sesiones de caja',
  posSessionLine: 'líneas de cierre de caja',
  priceList: 'listas de precios',
  priceListRule: 'reglas de lista de precios',
  purchase: 'órdenes de compra',
  purchaseLine: 'líneas de compra',
  sale: 'ventas',
  saleLine: 'líneas de venta',
  auditLog: 'registros de auditoría',
  importBatch: 'lotes de importación',
  permission: 'permisos',
  role: 'roles',
  rolePermission: 'permisos por rol',
  syncQueueLog: 'cola de sincronización',
  systemParameter: 'parámetros del sistema',
  user: 'usuarios',
  userRole: 'roles de usuario',
  car: 'vehículos',
  carBrand: 'marcas de vehículo',
  carModel: 'modelos de vehículo',
  engine: 'motores',
  claim: 'reclamos de garantía',
  query: 'consultas',
  log: 'bitácora',
  difference: 'diferencias de caja',
  report: 'reportes',
  session: 'sesiones',
  limit: 'límite de crédito',
  status: 'estado de crédito',
  profile: 'perfil de cliente',
  batch: 'lotes de importación',
  cars: 'vehículos',
  compatibilities: 'compatibilidades',
  partners: 'clientes y proveedores',
  prices: 'precios',
  products: 'productos',
  stock: 'existencias',
  adjustment: 'ajustes de inventario',
  count: 'conteos físicos',
  receipt: 'recepciones de compra',
  dispatch: 'despachos',
  order: 'órdenes',
  cost: 'costos',
  price: 'precios de venta',
  document: 'documentos',
  practice: 'prácticas supervisadas',
  promotion: 'promociones',
  suggestion: 'sugerencias de reposición',
  supplier: 'proveedores',
  cash: 'caja',
  purchases: 'compras',
  sales: 'ventas',
  quote: 'cotizaciones',
  operation: 'operaciones offline',
}

const SPECIAL_PERMISSION_LABELS: Record<string, string> = {
  '*.*': 'Acceso completo al sistema',
  '*.*.read': 'Solo lectura en todo el sistema',
  'rbac.manage': 'Administrar roles y permisos',
  'audit.log.read': 'Ver bitácora de auditoría',
  'pricing.cost.read': 'Ver costos de productos',
  'pricing.cost.update': 'Editar costos de productos',
  'pricing.price.update': 'Editar precios de venta',
  'credit.limit.update': 'Modificar límites de crédito',
  'credit.limit.override': 'Autorizar ventas sobre límite de crédito',
  'credit.status.read': 'Ver estado de crédito',
  'purchasing.order.approve': 'Aprobar órdenes de compra',
  'purchasing.order.approve.unlimited': 'Aprobar compras sin límite de monto',
  'cashclosing.difference.authorize': 'Autorizar diferencias de caja',
  'cashclosing.pos.manage': 'Administrar cajas registradoras',
  'cashclosing.session.close': 'Cerrar sesiones de caja',
  'payments.receipt.extract': 'Extraer datos de comprobantes',
}

/**
 * Devuelve el nombre amigable en español para un módulo técnico.
 */
export function getModuleLabel(moduleKey: string): string {
  const normalized = moduleKey.trim().toLowerCase()
  return MODULE_LABELS[normalized] ?? 'Otros módulos'
}

/**
 * Convierte un código de permiso técnico en una etiqueta clara en español.
 */
export function getFriendlyPermissionLabel(
  code: string,
  fallbackDescription?: string | null,
): string {
  if (SPECIAL_PERMISSION_LABELS[code]) {
    return SPECIAL_PERMISSION_LABELS[code]
  }

  if (code.endsWith('.*')) {
    const mod = code.split('.')[0] ?? ''
    if (mod === '*') {
      return 'Acceso completo al sistema'
    }
    return `Acceso total a ${getModuleLabel(mod).toLowerCase()}`
  }

  const parts = code.split('.')
  if (parts.length >= 3) {
    const actionKey = parts[parts.length - 1]
    const entityKey = parts[parts.length - 2]

    if (entityKey === '*' && actionKey === 'read') {
      const mod = parts[0] ?? ''
      return `Ver todo en ${getModuleLabel(mod).toLowerCase()}`
    }

    const action = ACTION_LABELS[actionKey]
    const entity = ENTITY_LABELS[entityKey]
    if (action && entity) {
      return `${action} ${entity}`
    }
  }

  // Si la descripción del servidor no parece una cadena técnica en inglés, la usamos
  const cleaned = fallbackDescription?.trim()
  if (cleaned && !/^[a-z0-9_.*-]+$/i.test(cleaned)) {
    return cleaned
      .replace(/\bRead\b/gi, 'Ver')
      .replace(/\bCreate\b/gi, 'Crear')
      .replace(/\bUpdate\b/gi, 'Editar')
      .replace(/\bDelete\b/gi, 'Eliminar')
  }

  return 'Permiso personalizado del módulo'
}

/**
 * Construye el texto indexado para el buscador de permisos.
 */
export function getPermissionSearchText(
  code: string,
  moduleKey: string,
  description?: string | null,
): string {
  return [
    getFriendlyPermissionLabel(code, description),
    getModuleLabel(moduleKey),
    code,
  ]
    .join(' ')
    .toLowerCase()
}