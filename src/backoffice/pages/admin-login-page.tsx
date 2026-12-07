import { KeyRound, Lock, LogIn, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toHomologatedAppError } from '../../common/api/graphql-client'
import { HomologatedErrorAlert } from '../../common/components/homologated-error-alert'
import type { AppError } from '../../common/types/operational'
import { ApiHealthBadge } from '../components/api-health-badge'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { ALL_INTERNAL_ROLES, ROLE_LABELS } from '../data/navigation'
import type { InternalRole } from '../types/auth'

interface LocationState {
  from?: {
    pathname: string
  }
}

/**
 * Pantalla de Login Administrativo en /admin/login.
 */
export function AdminLoginPage() {
  const { login } = useBackofficeAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as LocationState | null

  const [email, setEmail] = useState('taller.prueba@example.test')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<InternalRole>('ADMIN_SISTEMA')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<AppError | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!email.trim() || !password.trim()) {
      setError({
        code: 'VAL-001',
        title: 'Credenciales incompletas',
        message: 'Debes ingresar tu correo o usuario y contraseña para continuar.',
        severity: 'warning',
      })
      return
    }

    setError(null)
    setIsSubmitting(true)
    try {
      await login(email, password, role)
      const target = state?.from?.pathname || '/admin/catalogo'
      navigate(target, { replace: true })
    } catch (err) {
      setError(
        toHomologatedAppError(
          err,
          'No se pudo iniciar sesión con las credenciales indicadas.',
        ),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleFillDemoCredentials = () => {
    setEmail('taller.prueba@example.test')
    setPassword('clave-de-prueba-1')
    setError(null)
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F9FA] px-4 py-10 font-sans text-slate-800">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 border-t-4 border-t-[#7A1622] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center space-y-3 text-center">
          <img
            src="/images/logo.png"
            alt="Logo Karsys Motriz"
            className="h-14 w-auto object-contain"
          />
          <div className="space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Acceso Administrativo
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Inicia sesión contra el servidor GraphQL de Karsys Motriz
            </p>
            <div className="pt-1">
              <ApiHealthBadge />
            </div>
          </div>
        </div>

        {error && (
          <HomologatedErrorAlert
            error={error}
            onDismiss={() => setError(null)}
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="admin-email"
              className="block text-xs font-semibold text-slate-700"
            >
              Correo corporativo
            </label>
            <div className="relative">
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="operador@karsys.com"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#7A1622] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/15"
              />
              <Mail className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold text-slate-700"
            >
              Contraseña
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#7A1622] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/15"
              />
              <Lock className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-role"
              className="block text-xs font-semibold text-slate-700"
            >
              Perfil operativo (RBAC)
            </label>
            <select
              id="admin-role"
              value={role}
              onChange={(event) => setRole(event.target.value as InternalRole)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus:border-[#7A1622] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/15"
            >
              {ALL_INTERNAL_ROLES.map((item) => (
                <option key={item} value={item}>
                  {ROLE_LABELS[item]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={handleFillDemoCredentials}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#0D9488]/40 bg-[#0D9488]/5 px-3 py-2 text-xs font-semibold text-[#0D9488] transition-colors hover:bg-[#0D9488]/10"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Cargar credenciales de prueba (Demo)</span>
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#7A1622] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              <span>
                {isSubmitting ? 'Autenticando...' : 'Ingresar al Backoffice'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
