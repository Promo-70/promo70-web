import type {
  BackofficeRouteMeta,
  BackofficeScreenCode,
  InternalRole,
} from '../types/auth'

/**
 * Pantallas visibles en el menú lateral durante el Modo Presentación Sprint 1.
 */
export const SPRINT_1_VISIBLE_SCREENS: ReadonlySet<BackofficeScreenCode> =
  new Set<BackofficeScreenCode>(['BO-02', 'BO-09', 'BO-10', 'BO-12'])
/**
 * Etiquetas legibles en español para los roles internos del Backoffice.
 */
export const ROLE_LABELS: Record<InternalRole, string> = {
  ADMIN_SISTEMA: 'Administrador del Sistema',
  GERENCIA: 'Gerencia',
  GESTOR_CATALOGO: 'Gestor de Catálogo',
  VENDEDOR_MOSTRADOR: 'Vendedor de Mostrador',
  VENDEDOR_REMOTO: 'Vendedor Remoto',
  CAJERO: 'Cajero',
  SUPERVISOR_FINANZAS: 'Supervisor de Finanzas',
  ALMACENISTA: 'Almacenista',
  SUPERVISOR_INVENTARIO: 'Supervisor de Inventario',
  COMPRADOR: 'Comprador',
  AUDITOR: 'Auditor',
}

export const ALL_INTERNAL_ROLES: ReadonlyArray<InternalRole> = [
  'ADMIN_SISTEMA',
  'GERENCIA',
  'GESTOR_CATALOGO',
  'VENDEDOR_MOSTRADOR',
  'VENDEDOR_REMOTO',
  'CAJERO',
  'SUPERVISOR_FINANZAS',
  'ALMACENISTA',
  'SUPERVISOR_INVENTARIO',
  'COMPRADOR',
  'AUDITOR',
]

/**
 * Catálogo maestro de rutas del Backoffice (BO-01 a BO-12) y sus permisos RBAC.
 */
export const BACKOFFICE_ROUTES: ReadonlyArray<BackofficeRouteMeta> = [
  {
    code: 'BO-01',
    title: 'Dashboard Ejecutivo y Operativo',
    shortLabel: 'Inicio',
    path: '/admin',
    group: 'Operación',
    allowedRoles: ALL_INTERNAL_ROLES,
    description:
      'Indicadores operativos, alertas de tasa BCV, colas críticas y resumen por canal.',
  },
  {
    code: 'BO-02',
    title: 'Catálogo Maestro, Kits y Equivalencias',
    shortLabel: 'Catálogo',
    path: '/admin/catalogo',
    group: 'Operación',
    allowedRoles: [
      'GESTOR_CATALOGO',
      'ADMIN_SISTEMA',
      'VENDEDOR_MOSTRADOR',
      'VENDEDOR_REMOTO',
      'ALMACENISTA',
      'COMPRADOR',
    ],
    description:
      'Gestión de SKUs, precios USD/VES, variables determinantes (RN-01) y equivalencias (RN-02).',
  },
  {
    code: 'BO-03',
    title: 'Mostrador / POS Web',
    shortLabel: 'Punto de Venta',
    path: '/admin/ventas/pos',
    group: 'Ventas',
    allowedRoles: [
      'VENDEDOR_MOSTRADOR',
      'VENDEDOR_REMOTO',
      'CAJERO',
      'ADMIN_SISTEMA',
    ],
    description:
      'Cotización y venta asistida en mostrador con soporte de contingencia offline (RNF-04).',
  },
  {
    code: 'BO-04',
    title: 'Pedidos Web, Reservas y Despacho',
    shortLabel: 'Pedidos y Despacho',
    path: '/admin/ventas/pedidos',
    group: 'Ventas',
    allowedRoles: [
      'VENDEDOR_MOSTRADOR',
      'VENDEDOR_REMOTO',
      'ALMACENISTA',
      'SUPERVISOR_INVENTARIO',
      'ADMIN_SISTEMA',
    ],
    description:
      'Tablero operativo de reservas temporales, picking multi-ubicación y despachos.',
  },
  {
    code: 'BO-05',
    title: 'Caja, Conciliación de Pagos y Tasa BCV',
    shortLabel: 'Caja y Conciliación',
    path: '/admin/finanzas/caja',
    group: 'Finanzas',
    allowedRoles: ['CAJERO', 'SUPERVISOR_FINANZAS', 'ADMIN_SISTEMA'],
    description:
      'Verificación de pagos reportados (RN-07), pagos mixtos y gestión de tasa BCV.',
  },
  {
    code: 'BO-06',
    title: 'Facturación y Notas de Crédito/Débito',
    shortLabel: 'Facturación',
    path: '/admin/finanzas/facturacion',
    group: 'Finanzas',
    allowedRoles: ['CAJERO', 'SUPERVISOR_FINANZAS', 'ADMIN_SISTEMA'],
    description:
      'Emisión de comprobantes internos/fiscales y notas de crédito o débito vinculadas.',
  },
  {
    code: 'BO-07',
    title: 'Cuentas por Cobrar y Crédito B2B',
    shortLabel: 'Cuentas por Cobrar',
    path: '/admin/finanzas/cxc',
    group: 'Finanzas',
    allowedRoles: ['SUPERVISOR_FINANZAS', 'GERENCIA', 'ADMIN_SISTEMA'],
    description:
      'Evaluación de talleres B2B, límites de crédito, antigüedad de saldos y cobranzas.',
  },
  {
    code: 'BO-08',
    title: 'Inventario Multi-Ubicación y Kardex',
    shortLabel: 'Inventario',
    path: '/admin/inventario/kardex',
    group: 'Inventario y Compras',
    allowedRoles: [
      'ALMACENISTA',
      'SUPERVISOR_INVENTARIO',
      'AUDITOR',
      'ADMIN_SISTEMA',
    ],
    description:
      'Existencias por ubicación física, stock vendible vs reservado y conteo cíclico.',
  },
  {
    code: 'BO-09',
    title: 'Recepción, Ajustes y Transferencias',
    shortLabel: 'Entradas y Salidas',
    path: '/admin/inventario/movimientos',
    group: 'Inventario y Compras',
    allowedRoles: ['ALMACENISTA', 'SUPERVISOR_INVENTARIO', 'ADMIN_SISTEMA'],
    description:
      'Actas de recepción de compra, transferencias internas y ajustes supervisados.',
  },
  {
    code: 'BO-10',
    title: 'Compras, Proveedores y Reposición IA',
    shortLabel: 'Compras',
    path: '/admin/inventario/compras',
    group: 'Inventario y Compras',
    allowedRoles: ['COMPRADOR', 'GERENCIA', 'ADMIN_SISTEMA'],
    description:
      'Órdenes de compra, impacto en márgenes y reposición sugerida por IA (RN-18).',
  },
  {
    code: 'BO-11',
    title: 'Garantías, RMA y Devoluciones',
    shortLabel: 'Garantías y Devoluciones',
    path: '/admin/postventa/rma',
    group: 'Postventa y Sistema',
    allowedRoles: [
      'VENDEDOR_MOSTRADOR',
      'VENDEDOR_REMOTO',
      'SUPERVISOR_INVENTARIO',
      'SUPERVISOR_FINANZAS',
      'ADMIN_SISTEMA',
    ],
    description:
      'Recepción, dictamen técnico, cuarentena (RN-14) y resolución de garantías.',
  },
  {
    code: 'BO-12',
    title: 'Gobernanza IA, Auditoría y Sistema',
    shortLabel: 'Configuración y Auditoría',
    path: '/admin/sistema/auditoria',
    group: 'Postventa y Sistema',
    allowedRoles: ['ADMIN_SISTEMA', 'AUDITOR'],
    description:
      'Visor inmutable de AuditLog, métricas de calidad IA, usuarios RBAC y parámetros.',
  },
]

/**
 * Verifica si un rol interno tiene acceso a una ruta protegida.
 */
export function canAccessRoute(
  role: InternalRole | undefined,
  allowedRoles: ReadonlyArray<InternalRole>,
): boolean {
  if (!role) {
    return false
  }
  return allowedRoles.includes(role)
}
