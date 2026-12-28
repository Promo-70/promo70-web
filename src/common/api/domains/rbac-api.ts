import { graphqlRequest } from '../graphql-client'

/**
 * Permiso del catálogo RBAC según schema.gql (Permission).
 */
export interface BackendPermission {
  id: string
  code: string
  module: string
  description: string | null
}

/**
 * Relación rol-permiso según schema.gql (RolePermission).
 */
export interface BackendRolePermission {
  id: string
  permission: BackendPermission
}

/**
 * Rol del sistema según schema.gql (Role).
 */
export interface BackendRole {
  id: string
  publicId: string
  code: string
  name: string
  description: string | null
  isActive: boolean
  rolePermissions: BackendRolePermission[]
}

/**
 * Relación usuario-rol según schema.gql (UserRole).
 */
export interface BackendUserRole {
  id: string
  assignedAt: string
  role: {
    id: string
    code: string
    name: string
    isActive: boolean
  }
}

/**
 * Usuario interno según schema.gql (User).
 */
export interface BackendUser {
  id: string
  publicId: string
  username: string
  email: string
  fullName: string
  isActive: boolean
  createdAt: string
  updatedAt: string
  userRolesAsUser: BackendUserRole[]
}

export interface CreateStaffUserInput {
  username: string
  email: string
  fullName: string
  roleCodes: string[]
}

export interface CreateStaffUserResult {
  invitationSent: boolean
  user: Pick<
    BackendUser,
    'id' | 'publicId' | 'username' | 'email' | 'fullName' | 'isActive'
  >
}

export interface SetUserActiveInput {
  publicId: string
  active: boolean
  /** Obligatorio al desactivar; se registra en la auditoría. */
  reason?: string
}

interface AuthOptions {
  accessToken: string
  signal?: AbortSignal
}

const USERS_QUERY = `
  query ListUsers($skip: Int, $take: Int, $where: UserWhereInput) {
    users(skip: $skip, take: $take, where: $where) {
      id
      publicId
      username
      email
      fullName
      isActive
      createdAt
      updatedAt
      userRolesAsUser {
        id
        assignedAt
        role {
          id
          code
          name
          isActive
        }
      }
    }
    usersCount(where: $where)
  }
`

const ROLES_QUERY = `
  query ListRoles($isActive: Boolean) {
    roles(isActive: $isActive) {
      id
      publicId
      code
      name
      description
      isActive
      rolePermissions {
        id
        permission {
          id
          code
          module
          description
        }
      }
    }
  }
`

const PERMISSIONS_QUERY = `
  query ListPermissions($module: String) {
    permissions(module: $module) {
      id
      code
      module
      description
    }
  }
`

const MY_PERMISSIONS_QUERY = `
  query MyPermissions {
    myPermissions
  }
`

const CREATE_STAFF_USER_MUTATION = `
  mutation CreateStaffUser($input: CreateStaffUserInput!) {
    createStaffUser(input: $input) {
      invitationSent
      user {
        id
        publicId
        username
        email
        fullName
        isActive
      }
    }
  }
`

const SET_USER_ACTIVE_MUTATION = `
  mutation SetUserActive($input: SetUserActiveInput!) {
    setUserActive(input: $input) {
      id
      publicId
      username
      email
      fullName
      isActive
    }
  }
`

const ASSIGN_ROLE_MUTATION = `
  mutation AssignRole($userId: BigInt!, $roleCode: String!, $reason: String) {
    assignRole(userId: $userId, roleCode: $roleCode, reason: $reason) {
      id
      assignedAt
      role {
        id
        code
        name
        isActive
      }
    }
  }
`

const REVOKE_ROLE_MUTATION = `
  mutation RevokeRole($userId: BigInt!, $roleCode: String!, $reason: String) {
    revokeRole(userId: $userId, roleCode: $roleCode, reason: $reason)
  }
`

const GRANT_PERMISSION_MUTATION = `
  mutation GrantPermission(
    $roleCode: String!
    $permissionCode: String!
    $reason: String
  ) {
    grantPermission(
      roleCode: $roleCode
      permissionCode: $permissionCode
      reason: $reason
    ) {
      id
      permission {
        id
        code
        module
        description
      }
    }
  }
`

const REVOKE_PERMISSION_MUTATION = `
  mutation RevokePermission(
    $roleCode: String!
    $permissionCode: String!
    $reason: String
  ) {
    revokePermission(
      roleCode: $roleCode
      permissionCode: $permissionCode
      reason: $reason
    )
  }
`

/**
 * Consulta la lista paginada de usuarios y el total disponible.
 */
export async function fetchUsers({
  skip = 0,
  take = 50,
  isActive,
  accessToken,
  signal,
}: AuthOptions & {
  skip?: number
  take?: number
  isActive?: boolean
}): Promise<{ users: BackendUser[]; total: number }> {
  const where = isActive === undefined ? undefined : { isActive }
  const data = await graphqlRequest<
    { users: BackendUser[]; usersCount: number },
    { skip: number; take: number; where?: { isActive: boolean } }
  >(USERS_QUERY, { skip, take, where }, { accessToken, signal })
  return { users: data.users, total: data.usersCount }
}

/**
 * Consulta los roles configurados junto con sus permisos (`rbac.manage`).
 */
export async function fetchRoles({
  isActive,
  accessToken,
  signal,
}: AuthOptions & { isActive?: boolean }): Promise<BackendRole[]> {
  const data = await graphqlRequest<
    { roles: BackendRole[] },
    { isActive?: boolean }
  >(ROLES_QUERY, { isActive }, { accessToken, signal })
  return data.roles
}

/**
 * Consulta el catálogo de permisos del sistema (`rbac.manage`).
 */
export async function fetchPermissions({
  module,
  accessToken,
  signal,
}: AuthOptions & { module?: string }): Promise<BackendPermission[]> {
  const data = await graphqlRequest<
    { permissions: BackendPermission[] },
    { module?: string }
  >(PERMISSIONS_QUERY, { module }, { accessToken, signal })
  return data.permissions
}

/**
 * Consulta los permisos efectivos del usuario con sesión activa.
 */
export async function fetchMyPermissions({
  accessToken,
  signal,
}: AuthOptions): Promise<string[]> {
  const data = await graphqlRequest<{ myPermissions: string[] }>(
    MY_PERMISSIONS_QUERY,
    undefined,
    { accessToken, signal },
  )
  return data.myPermissions
}

/**
 * Crea una cuenta activa de personal interno y envía invitación por correo (`security.user.create`).
 */
export async function createStaffUser({
  input,
  accessToken,
  signal,
}: AuthOptions & { input: CreateStaffUserInput }): Promise<CreateStaffUserResult> {
  const data = await graphqlRequest<
    { createStaffUser: CreateStaffUserResult },
    { input: CreateStaffUserInput }
  >(CREATE_STAFF_USER_MUTATION, { input }, { accessToken, signal })
  return data.createStaffUser
}

/**
 * Activa o desactiva un usuario interno (`security.user.update`).
 * Para desactivar es obligatorio indicar `reason`.
 */
export async function setUserActive({
  input,
  accessToken,
  signal,
}: AuthOptions & { input: SetUserActiveInput }): Promise<
  Pick<BackendUser, 'id' | 'publicId' | 'username' | 'email' | 'fullName' | 'isActive'>
> {
  const data = await graphqlRequest<
    {
      setUserActive: Pick<
        BackendUser,
        'id' | 'publicId' | 'username' | 'email' | 'fullName' | 'isActive'
      >
    },
    { input: SetUserActiveInput }
  >(SET_USER_ACTIVE_MUTATION, { input }, { accessToken, signal })
  return data.setUserActive
}

/**
 * Asigna un rol a un usuario e invalida su caché de permisos (`rbac.manage`).
 */
export async function assignRole({
  userId,
  roleCode,
  reason,
  accessToken,
  signal,
}: AuthOptions & {
  userId: string
  roleCode: string
  reason?: string
}): Promise<BackendUserRole> {
  const data = await graphqlRequest<
    { assignRole: BackendUserRole },
    { userId: string; roleCode: string; reason?: string }
  >(
    ASSIGN_ROLE_MUTATION,
    { userId, roleCode, reason: reason?.trim() || undefined },
    { accessToken, signal },
  )
  return data.assignRole
}

/**
 * Revoca un rol de un usuario e invalida su caché de permisos (`rbac.manage`).
 */
export async function revokeRole({
  userId,
  roleCode,
  reason,
  accessToken,
  signal,
}: AuthOptions & {
  userId: string
  roleCode: string
  reason?: string
}): Promise<boolean> {
  const data = await graphqlRequest<
    { revokeRole: boolean },
    { userId: string; roleCode: string; reason?: string }
  >(
    REVOKE_ROLE_MUTATION,
    { userId, roleCode, reason: reason?.trim() || undefined },
    { accessToken, signal },
  )
  return data.revokeRole
}

/**
 * Otorga un permiso a un rol (`rbac.manage`).
 */
export async function grantPermission({
  roleCode,
  permissionCode,
  reason,
  accessToken,
  signal,
}: AuthOptions & {
  roleCode: string
  permissionCode: string
  reason?: string
}): Promise<BackendRolePermission> {
  const data = await graphqlRequest<
    { grantPermission: BackendRolePermission },
    { roleCode: string; permissionCode: string; reason?: string }
  >(
    GRANT_PERMISSION_MUTATION,
    { roleCode, permissionCode, reason: reason?.trim() || undefined },
    { accessToken, signal },
  )
  return data.grantPermission
}

/**
 * Revoca un permiso de un rol (`rbac.manage`).
 */
export async function revokePermission({
  roleCode,
  permissionCode,
  reason,
  accessToken,
  signal,
}: AuthOptions & {
  roleCode: string
  permissionCode: string
  reason?: string
}): Promise<boolean> {
  const data = await graphqlRequest<
    { revokePermission: boolean },
    { roleCode: string; permissionCode: string; reason?: string }
  >(
    REVOKE_PERMISSION_MUTATION,
    { roleCode, permissionCode, reason: reason?.trim() || undefined },
    { accessToken, signal },
  )
  return data.revokePermission
}