import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
} from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import {
  registerSchema,
  type RegisterFormValues,
} from '../../shared/utils/auth-schemas'
import { AuthShell } from '../components/auth-shell'
import { useClientSession } from '../context/use-client-session'

/**
 * Registro de cuenta de cliente con validación en cliente y confirmación
 * obligatoria de correo (UI-WEB-002, UT-PL-010).
 */
export function RegisterPage() {
  const { registerAccount, confirmEmailByToken } = useClientSession()
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null)
  const [demoConfirmToken, setDemoConfirmToken] = useState<string | null>(null)
  const [emailConfirmedMessage, setEmailConfirmedMessage] = useState<
    string | null
  >(null)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  })

  const onSubmit = (values: RegisterFormValues) => {
    const result = registerAccount({
      fullName: values.fullName,
      email: values.email,
      password: values.password,
    })
    setSubmittedMessage(result.message)
    setDemoConfirmToken(result.demoToken ?? null)
    setEmailConfirmedMessage(null)
  }

  const handleSimulateConfirm = () => {
    if (!demoConfirmToken) return
    const result = confirmEmailByToken(demoConfirmToken)
    setEmailConfirmedMessage(result.message)
    if (result.ok) {
      setDemoConfirmToken(null)
    }
  }

  return (
    <AuthShell
      eyebrow="Registro de cliente"
      title="Crear cuenta en Karsys"
      subtitle="Registra tu cuenta para guardar tus vehículos, realizar pedidos en línea y dar seguimiento a tus garantías."
    >
      {submittedMessage ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-3 rounded-2xl border border-brand-secondary/35 p-4 text-sm text-brand-black"
            style={{
              backgroundColor: 'rgb(var(--brand-secondary-rgb) / 0.08)',
            }}
          >
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-brand-secondary"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-bold">Revisa tu correo electrónico</p>
              <p className="text-xs leading-relaxed text-brand-black/75">
                {submittedMessage}
              </p>
            </div>
          </div>

          {emailConfirmedMessage ? (
            <div
              role="status"
              className="rounded-xl border border-brand-secondary/35 p-3 text-xs font-semibold text-brand-secondary"
              style={{
                backgroundColor: 'rgb(var(--brand-secondary-rgb) / 0.08)',
              }}
            >
              {emailConfirmedMessage}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 pl-1 pt-1">
            {demoConfirmToken ? (
              <button
                type="button"
                onClick={handleSimulateConfirm}
                className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-secondary px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm hover:opacity-90"
              >
                <span className="skew-x-12">
                  Simular confirmación de correo
                </span>
              </button>
            ) : null}

            <Link
              to="/iniciar-sesion"
              className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm hover:bg-brand-primary-hover"
            >
              <span className="skew-x-12">Ir a iniciar sesión</span>
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-4"
        >
          <div>
            <label
              htmlFor="reg-fullname"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-brand-black/80"
            >
              Nombre completo
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-brand-silver"
                aria-hidden="true"
              />
              <input
                id="reg-fullname"
                type="text"
                autoComplete="name"
                placeholder="Ej. María Rodríguez"
                aria-invalid={Boolean(errors.fullName)}
                {...register('fullName')}
                className="w-full rounded-xl border border-brand-silver/50 bg-brand-white py-2.5 pl-10 pr-3.5 text-sm text-brand-black placeholder:text-brand-silver focus:border-brand-primary focus:outline-none"
              />
            </div>
            {errors.fullName ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-brand-primary">
                {errors.fullName.message}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="reg-email"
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
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder="correo@ejemplo.com"
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
                className="w-full rounded-xl border border-brand-silver/50 bg-brand-white py-2.5 pl-10 pr-3.5 text-sm text-brand-black placeholder:text-brand-silver focus:border-brand-primary focus:outline-none"
              />
            </div>
            {errors.email ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-brand-primary">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-brand-black/80"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-brand-silver"
                aria-hidden="true"
              />
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Mínimo 8 caracteres, una mayúscula y un número"
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
                className="w-full rounded-xl border border-brand-silver/50 bg-brand-white py-2.5 pl-10 pr-10 text-sm text-brand-black placeholder:text-brand-silver focus:border-brand-primary focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Ocultar clave' : 'Mostrar clave'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-brand-silver transition-colors hover:text-brand-primary"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.password ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-brand-primary">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="reg-confirm-password"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-brand-black/80"
            >
              Confirmar contraseña
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-brand-silver"
                aria-hidden="true"
              />
              <input
                id="reg-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Repite tu contraseña"
                aria-invalid={Boolean(errors.confirmPassword)}
                {...register('confirmPassword')}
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
            {errors.confirmPassword ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-brand-primary">
                {errors.confirmPassword.message}
              </p>
            ) : null}
          </div>

          <div className="px-1 pt-1">
            <button
              type="submit"
              className="group inline-flex w-full -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
            >
              <span className="inline-flex skew-x-12 items-center gap-2">
                Crear cuenta
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </span>
            </button>
          </div>
        </form>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-brand-silver/25 pt-5 text-xs">
        <span className="text-brand-black/70">¿Ya tienes cuenta?</span>
        <Link
          to="/iniciar-sesion"
          className="font-bold uppercase tracking-wider text-brand-secondary hover:underline"
        >
          Iniciar sesión
        </Link>
      </div>
    </AuthShell>
  )
}
