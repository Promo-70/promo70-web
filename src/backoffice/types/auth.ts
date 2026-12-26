/**
 * Roles internos autorizados para operar en el Backoffice (RBAC).
 */
export type InternalRole =
  | 'ADMIN_SISTEMA'
  | 'GERENCIA'
  | 'GESTOR_CATALOGO'
  | 'VENDEDOR_MOSTRADOR'
  | 'VENDEDOR_REMOTO'
  | 'CAJERO'
  | 'SUPERVISOR_FINANZAS'
  | 'ALMACENISTA'
  | 'SUPERVISOR_INVENTARIO'
  | 'COMPRADOR'
  | 'AUDITOR'

/**
 * Códigos de pantallas del Bloque B (Backoffice) según ui-architecture.md.
 */
export type BackofficeScreenCode =
  | 'BO-01'
  | 'BO-02'
  | 'BO-03'
  | 'BO-04'
  | 'BO-05'
  | 'BO-06'
  | 'BO-07'
  | 'BO-08'
  | 'BO-09'
  | 'BO-10'
  | 'BO-11'
  | 'BO-12'

/**
 * Agrupación modular para el menú lateral del Backoffice.
 */
export type BackofficeModuleGroup =
  | 'Operación'
  | 'Ventas'
  | 'Finanzas'
  | 'Inventario y Compras'
  | 'Postventa y Sistema'

/**
 * Usuario autenticado del entorno administrativo.
 */
export interface BackofficeUser {
  id: string
  fullName: string
  email: string
  role: InternalRole
  accessToken?: string | null
  refreshToken?: string | null
  accessExpiresAt?: number | null
  refreshExpiresAt?: number | null
}

/**
 * Definición de ruta y permisos RBAC para cada pantalla del Backoffice.
 */
export interface BackofficeRouteMeta {
  code: BackofficeScreenCode
  title: string
  shortLabel: string
  path: string
  group: BackofficeModuleGroup
  allowedRoles: ReadonlyArray<InternalRole>
  description: string
}
