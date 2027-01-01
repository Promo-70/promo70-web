import { graphqlRequest } from '../graphql-client'

/**
 * Datos básicos del usuario responsable de una acción auditada.
 * Es nulo únicamente en tareas automáticas del sistema.
 */
export interface BackendAuditLogUser {
  username: string
  fullName: string
  email: string
}

/**
 * Registro inmutable de la bitácora de auditoría según schema.gql (`AuditLog`).
 */
export interface BackendAuditLog {
  id: string
  publicId: string
  userId: string | null
  user: BackendAuditLogUser | null
  action: string
  entityName: string
  entityPublicId: string
  oldValues: Record<string, unknown> | null
  newValues: Record<string, unknown> | null
  reason: string | null
  traceId: string
  createdAt: string
}

/**
 * Filtros soportados por `auditLogs` y `auditLogsCount` (`AuditLogFilter`).
 */
export interface AuditLogFilterInput {
  from: string
  to: string
  action?: string
  entityName?: string
  entityPublicId?: string
  userId?: string
}

export interface FetchAuditLogsParams {
  filter: AuditLogFilterInput
  skip?: number
  take?: number
  accessToken: string
  signal?: AbortSignal
}

export interface FetchAuditLogsResult {
  logs: BackendAuditLog[]
  total: number
}

const AUDIT_LOGS_QUERY = `
  query AuditLogs($filter: AuditLogFilter!, $skip: Int, $take: Int) {
    auditLogs(filter: $filter, skip: $skip, take: $take) {
      id
      publicId
      userId
      user {
        username
        fullName
        email
      }
      action
      entityName
      entityPublicId
      oldValues
      newValues
      reason
      traceId
      createdAt
    }
    auditLogsCount(filter: $filter)
  }
`

/**
 * Consulta la bitácora de auditoría y su conteo total en una sola petición GraphQL (`audit.log.read`).
 */
export async function fetchAuditLogs({
  filter,
  skip = 0,
  take = 20,
  accessToken,
  signal,
}: FetchAuditLogsParams): Promise<FetchAuditLogsResult> {
  const data = await graphqlRequest<
    { auditLogs: BackendAuditLog[]; auditLogsCount: number },
    { filter: AuditLogFilterInput; skip: number; take: number }
  >(AUDIT_LOGS_QUERY, { filter, skip, take }, { accessToken, signal })

  return {
    logs: data.auditLogs,
    total: data.auditLogsCount,
  }
}
