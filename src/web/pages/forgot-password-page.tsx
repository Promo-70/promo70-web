import { zodResolver } from '@hookform/resolvers/zod'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Mail,
} from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordFormValues,
  type ResetPasswordFormValues,
} from '../../shared/utils/auth-schemas'
import { AuthShell } from '../components/auth-shell'
import { useClientSession } from '../context/use-client-session'

/**
 * Flujo completo de recuperación y restablecimiento de contraseña
 * (UI-WEB-003, IT-PL-002): mensaje neutro, enlace de un solo uso y vigencia de 30 min.
 */
export function ForgotPasswordPage() {
  const { requestPasswordReset, resetPasswordWithToken } = useClientSession()

  const [requestNotice, setRequestNotice] = useState<string | null>(null)
  const [generatedToken, setGeneratedToken] = useState<string | null>(null)
  const [activeResetToken, setActiveResetToken] = useState<string | null>(null)
  const [resetFeedback, setResetFeedback] = useState<{
    ok: boolean
    code?: string
    message: string
  } | null>(null)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const requestForm = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  const resetForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  })

  const handleRequestSubmit = (values: ForgotPasswordFormValues) => {
    const result = requestPasswordReset(values.email)
    setRequestNotice(result.message)
    setGeneratedToken(result.demoToken ?? null)
    setActiveResetToken(null)
    setResetFeedback(null)
  }

  const handleResetSubmit = (values: ResetPasswordFormValues) => {
    if (!activeResetToken) return
    const result = resetPasswordWithToken(activeResetToken, values.newPassword)
    setResetFeedback({
      ok: result.ok,
      code: result.code,
      message: result.message,
    })
  }

  const handleBackToRequest = () => {
    setActiveResetToken(null)
    setResetFeedback(null)
    setRequestNotice(null)
    resetForm.reset()
  }

  return (
    <AuthShell
      eyebrow="Recuperación de acceso"
      title={
        activeResetToken ? 'Definir nueva contraseña' : 'Restablecer contraseña'
      }
      subtitle={
        activeResetToken
          ? 'Ingresa tu nueva contraseña. El enlace de restablecimiento es de un solo uso y tiene vigencia de 30 minutos.'
          : 'Ingresa el correo asociado a tu cuenta para recibir un enlace seguro de restablecimiento.'
      }
    >
      {activeResetToken ? (
        <div className="space-y-4">
          {resetFeedback ? (
            <div
              role={resetFeedback.ok ? 'status' : 'alert'}
              className={`flex items-start gap-2.5 rounded-2xl border p-4 text-xs font-medium ${
                resetFeedback.ok
                  ? 'border-brand-secondary/35 text-brand-secondary'
                  : 'border-brand-primary/35 text-brand-primary'
              }`}
              style={{
                backgroundColor: resetFeedback.ok
                  ? 'rgb(var(--brand-secondary-rgb) / 0.08)'
                  : 'rgb(var(--brand-primary-rgb) / 0.07)',
              }}
            >
              {resetFeedback.ok ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <div className="space-y-2.5">
                <p>{resetFeedback.message}</p>
                {resetFeedback.code === 'PL-002' ||
                resetFeedback.code === 'AUTH-400' ? (
                  <button
                    type="button"
                    onClick={handleBackToRequest}
                    className="rounded-lg bg-brand-primary px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-white hover:bg-brand-primary-hover"
                  >
                    Solicitar un nuevo enlace
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {!resetFeedback?.ok ? (
            <form
              onSubmit={resetForm.handleSubmit(handleResetSubmit)}
              noValidate
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="reset-new-password"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-brand-black/80"
                >
                  Nueva contraseña
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-brand-silver"
                    aria-hidden="true"
                  />
                  <input
                    id="reset-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Mínimo 8 caracteres, mayúscula y número"
                    {...resetForm.register('newPassword')}
                    className="w-full rounded-xl border border-brand-silver/50 bg-brand-white py-2.5 pl-10 pr-10 text-sm text-brand-black placeholder:text-brand-silver focus:border-brand-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showNewPassword
                        ? 'Ocultar nueva clave'
                        : 'Mostrar nueva clave'
                    }
                    aria-pressed={showNewPassword}
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-brand-silver transition-colors hover:text-brand-primary"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {resetForm.formState.errors.newPassword ? (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-brand-primary">
                    {resetForm.formState.errors.newPassword.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-brand-black/80"
                >
                  Confirmar nueva contraseña
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-brand-silver"
                    aria-hidden="true"
                  />
                  <input
                    id="reset-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Repite la nueva contraseña"
                    {...resetForm.register('confirmPassword')}
                    className="w-full rounded-xl border border-brand-silver/50 bg-brand-white py-2.5 pl-10 pr-10 text-sm text-brand-black placeholder:text-brand-silver focus:border-brand-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={
                      showConfirmPassword
                        ? 'Ocultar confirmación de clave'
                        : 'Mostrar confirmación de clave'
                    }
                    aria-pressed={showConfirmPassword}
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-brand-silver transition-colors hover:text-brand-primary"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {resetForm.formState.errors.confirmPassword ? (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-brand-primary">
                    {resetForm.formState.errors.confirmPassword.message}
                  </p>
                ) : null}
              </div>

              <div className="px-1 pt-1">
                <button
                  type="submit"
                  className="group inline-flex w-full -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-brand-white shadow-sm hover:bg-brand-primary-hover"
                >
                  <span className="inline-flex skew-x-12 items-center gap-2">
                    Guardar nueva contraseña
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="pl-1">
              <Link
                to="/iniciar-sesion"
                className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white hover:bg-brand-primary-hover"
              >
                <span className="skew-x-12">Ir a iniciar sesión</span>
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {requestNotice ? (
            <div
              role="status"
              className="space-y-3 rounded-2xl border border-brand-secondary/35 p-4 text-xs text-brand-black"
              style={{
                backgroundColor: 'rgb(var(--brand-secondary-rgb) / 0.08)',
              }}
            >
              <p className="font-medium leading-relaxed">{requestNotice}</p>

              {/* Controles de prototipo para probar enlace vigente y vencido */}
              <div className="flex flex-wrap gap-2 pt-1">
                {generatedToken ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveResetToken(generatedToken)
                      setResetFeedback(null)
                    }}
                    className="rounded-lg bg-brand-secondary px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-white hover:opacity-90"
                  >
                    Abrir enlace recibido (vigente)
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setActiveResetToken('enlace-vencido-31min')
                    setResetFeedback(null)
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-brand-primary px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-brand-primary hover:bg-brand-primary hover:text-brand-white"
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Probar enlace vencido (&gt; 30 min)
                </button>
              </div>
            </div>
          ) : null}

          <form
            onSubmit={requestForm.handleSubmit(handleRequestSubmit)}
            noValidate
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-brand-black/80"
              >
                Correo electrónico
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-brand-silver"
                  aria-hidden="true"
                />
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  placeholder="correo@ejemplo.com"
                  {...requestForm.register('email')}
                  className="w-full rounded-xl border border-brand-silver/50 bg-brand-white py-2.5 pl-10 pr-3.5 text-sm text-brand-black placeholder:text-brand-silver focus:border-brand-primary focus:outline-none"
                />
              </div>
              {requestForm.formState.errors.email ? (
                <p role="alert" className="mt-1.5 text-xs font-medium text-brand-primary">
                  {requestForm.formState.errors.email.message}
                </p>
              ) : null}
            </div>

            <div className="px-1 pt-1">
              <button
                type="submit"
                className="group inline-flex w-full -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-brand-white shadow-sm hover:bg-brand-primary-hover"
              >
                <span className="inline-flex skew-x-12 items-center gap-2">
                  Enviar enlace de restablecimiento
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="mt-6 border-t border-brand-silver/25 pt-5 text-center text-xs">
        <Link
          to="/iniciar-sesion"
          className="font-bold uppercase tracking-wider text-brand-secondary hover:underline"
        >
          Volver a iniciar sesión
        </Link>
      </div>
    </AuthShell>
  )
}
