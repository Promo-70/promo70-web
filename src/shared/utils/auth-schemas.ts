import { z } from 'zod'

const PASSWORD_POLICY = z
  .string()
  .min(1, 'VAL-001: Ingresa una contraseña.')
  .min(8, 'VAL-002: La contraseña debe tener al menos 8 caracteres.')
  .regex(
    /[A-Z]/,
    'VAL-002: La contraseña debe incluir al menos una letra mayúscula.',
  )
  .regex(/[0-9]/, 'VAL-002: La contraseña debe incluir al menos un número.')

/**
 * Esquema de validación para registro de cuenta de cliente (UI-WEB-002).
 */
export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(1, 'VAL-001: Ingresa tu nombre completo.')
      .min(3, 'VAL-001: El nombre debe tener al menos 3 caracteres.'),
    email: z
      .string()
      .trim()
      .min(1, 'VAL-001: Ingresa tu correo electrónico.')
      .email('VAL-001: Ingresa un correo electrónico válido.'),
    password: PASSWORD_POLICY,
    confirmPassword: z
      .string()
      .min(1, 'VAL-001: Confirma tu contraseña.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'VAL-002: Las contraseñas no coinciden.',
  })

export type RegisterFormValues = z.infer<typeof registerSchema>

/**
 * Esquema de validación para inicio de sesión (UI-WEB-002).
 */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'VAL-001: Ingresa tu correo electrónico.')
    .email('VAL-001: Ingresa un correo electrónico válido.'),
  password: z.string().min(1, 'VAL-001: Ingresa tu contraseña.'),
})

export type LoginFormValues = z.infer<typeof loginSchema>

/**
 * Esquema para solicitar restablecimiento de contraseña (UI-WEB-003).
 */
export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'VAL-001: Ingresa tu correo electrónico.')
    .email('VAL-001: Ingresa un correo electrónico válido.'),
})

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>

/**
 * Esquema para definir nueva contraseña desde enlace de recuperación (UI-WEB-003).
 */
export const resetPasswordSchema = z
  .object({
    newPassword: PASSWORD_POLICY,
    confirmPassword: z
      .string()
      .min(1, 'VAL-001: Confirma tu nueva contraseña.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'VAL-002: Las contraseñas no coinciden.',
  })

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>
