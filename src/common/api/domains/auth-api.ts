import { graphqlRequest } from '../graphql-client'

export interface LoginInput {
  login: string
  password: string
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
  user: AuthApiUser
}

const LOGIN_MUTATION = `
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      accessToken
      expiresIn
      user {
        id
        username
        email
        fullName
        emailVerified
        roles
      }
    }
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
 * Autentica un operador contra /graphql y retorna el token JWT junto al usuario.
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
