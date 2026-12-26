import { graphqlRequest } from '../graphql-client'

export type AuthClient = 'BACKOFFICE' | 'WEB' | 'MOBILE'

export interface LoginInput {
  login: string
  password: string
  client?: AuthClient
}

export interface AuthApiUser {
  id: string
  username: string
  email: string
  fullName: string
  emailVerified: boolean
  roles: ReadonlyArray<string>
}

export interface LoginPayload {
  accessToken: string
  expiresIn: number
  refreshToken: string
  refreshExpiresIn: number
  user: AuthApiUser
}

const AUTH_PAYLOAD_FIELDS = `
  accessToken
  expiresIn
  refreshToken
  refreshExpiresIn
  user {
    id
    username
    email
    fullName
    emailVerified
    roles
  }
`

const LOGIN_MUTATION = `
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      ${AUTH_PAYLOAD_FIELDS}
    }
  }
`

const REFRESH_TOKEN_MUTATION = `
  mutation RefreshToken($token: String!) {
    refreshToken(token: $token) {
      ${AUTH_PAYLOAD_FIELDS}
    }
  }
`

const LOGOUT_MUTATION = `
  mutation Logout($refreshToken: String!) {
    logout(refreshToken: $refreshToken)
  }
`

const ME_QUERY = `
  query Me {
    me {
      id
      username
      email
      fullName
      emailVerified
      roles
    }
  }
`

/**
 * Autentica un operador contra /graphql y retorna el par accessToken + refreshToken junto al usuario.
 */
export async function loginWithBackend(
  input: LoginInput,
): Promise<LoginPayload> {
  const data = await graphqlRequest<
    { login: LoginPayload },
    { input: LoginInput }
  >(LOGIN_MUTATION, { input })
  return data.login
}

/**
 * Rota un refreshToken de un solo uso y obtiene un nuevo par de tokens.
 */
export async function refreshBackendSession(
  token: string,
): Promise<LoginPayload> {
  const data = await graphqlRequest<
    { refreshToken: LoginPayload },
    { token: string }
  >(REFRESH_TOKEN_MUTATION, { token }, { skipAuthRefresh: true })
  return data.refreshToken
}

/**
 * Revoca la familia del refreshToken en el servidor (cierre de sesión actual).
 */
export async function logoutFromBackend(
  accessToken: string,
  refreshToken: string,
): Promise<boolean> {
  const data = await graphqlRequest<
    { logout: boolean },
    { refreshToken: string }
  >(
    LOGOUT_MUTATION,
    { refreshToken },
    { accessToken, skipAuthRefresh: true },
  )
  return data.logout
}

/**
 * Consulta la sesión actual del token JWT activo.
 */
export async function fetchCurrentBackendUser(
  accessToken: string,
): Promise<AuthApiUser | null> {
  const data = await graphqlRequest<{ me: AuthApiUser | null }>(
    ME_QUERY,
    undefined,
    { accessToken },
  )
  return data.me
}
