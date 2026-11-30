import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  loginSchema,
  type LoginFormValues,
} from '../../shared/utils/auth-schemas'
import { AuthShell } from '../components/auth-shell'
import { useClientSession } from '../context/use-client-session'

interface LocationState {
  from?: string
}

/**
 * Vista de inicio de sesión de clientes de Karsys (UI-WEB-002, IT-PL-001, RNF-03).
 */
export function LoginPage() {
  const { loginWithCredentials } = useClientSession()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as LocationState | null
  const destination = state?.from ?? '/mi-perfil'

  const [serverError, setServerError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = (values: LoginFormValues) => {
    setServerError(null)
    const result = loginWithCredentials(values.email, values.password)
    if (!result.ok) {
      setServerError(result.message)
      return
    }
    navigate(destination, { replace: true })
  }

  return (
    <AuthShell
      eyebrow="Acceso de clientes"
      title="Iniciar sesión en Karsys"
      subtitle="Ingresa con tu correo confirmado para gestionar tus pedidos, vehículos guardados y estado de cuenta."
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {serverError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-brand-primary/35 p-3.5 text-xs font-medium text-brand-primary"
            style={{
              backgroundColor: 'rgb(var(--brand-primary-rgb) / 0.07)',
            }}
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{serverError}</span>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="login-email"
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
              id="login-email"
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
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-[11px] font-bold uppercase tracking-wider text-brand-black/80"
            >
              Contraseña
            </label>
            <Link
              to="/recuperar-contrasena"
              className="text-xs font-semibold text-brand-secondary hover:underline"
            >
              Olvidé mi contraseña
            </Link>
          </div>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-brand-silver"
              aria-hidden="true"
            />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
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

        <div className="px-1 pt-1">
          <button
            type="submit"
            className="group inline-flex w-full -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
          >
            <span className="inline-flex skew-x-12 items-center gap-2">
              Iniciar sesión
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </span>
          </button>
        </div>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-brand-silver/25 pt-5 text-xs">
        <span className="text-brand-black/70">¿Aún no tienes cuenta?</span>
        <Link
          to="/crear-cuenta"
          className="font-bold uppercase tracking-wider text-brand-secondary hover:underline"
        >
          Crear cuenta
        </Link>
      </div>
    </AuthShell>
  )
}
