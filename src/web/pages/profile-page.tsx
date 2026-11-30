import {
  ArrowRight,
  Bell,
  Car,
  CheckCircle2,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { formatDateTimeVe } from '../../shared/utils/formatters'
import { ClientPortalShell } from '../components/client-portal-shell'
import { useClientSession } from '../context/use-client-session'

interface VehicleFormErrors {
  brand?: string
  model?: string
  year?: string
}

/**
 * Vista «Mi perfil»: gestión de «Mis vehículos» para prefiltrado rápido
 * del catálogo y control del permiso de contacto comercial (UI-WEB-009, UT-SC-008).
 */
export function ProfilePage() {
  const {
    session,
    savedVehicles,
    addSavedVehicle,
    removeSavedVehicle,
    updateContactPermission,
  } = useClientSession()

  const [showAddForm, setShowAddForm] = useState(false)
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [year, setYear] = useState('')
  const [engine, setEngine] = useState('')
  const [plate, setPlate] = useState('')
  const [alias, setAlias] = useState('')
  const [vehicleErrors, setVehicleErrors] = useState<VehicleFormErrors>({})
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null)

  const handleAddVehicle = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: VehicleFormErrors = {}
    if (!brand.trim()) {
      nextErrors.brand = 'VAL-001: Ingresa la marca del vehículo.'
    }
    if (!model.trim()) {
      nextErrors.model = 'VAL-001: Ingresa el modelo del vehículo.'
    }
    const parsedYear = Number.parseInt(year, 10)
    if (
      !year.trim() ||
      !Number.isFinite(parsedYear) ||
      parsedYear < 1960 ||
      parsedYear > 2030
    ) {
      nextErrors.year = 'VAL-001: Ingresa un año válido.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setVehicleErrors(nextErrors)
      return
    }

    addSavedVehicle({
      brand: brand.trim(),
      model: model.trim(),
      year: parsedYear,
      engine: engine.trim() || 'Estándar',
      plate: plate.trim() || undefined,
      alias: alias.trim() || `${brand.trim()} ${model.trim()}`,
    })

    setBrand('')
    setModel('')
    setYear('')
    setEngine('')
    setPlate('')
    setAlias('')
    setVehicleErrors({})
    setShowAddForm(false)
  }

  const handleTogglePermission = (checked: boolean) => {
    updateContactPermission(checked)
    const timestamp = formatDateTimeVe(new Date().toISOString())
    setPermissionNotice(
      checked
        ? `Consentimiento de contacto comercial activado el ${timestamp}.`
        : `Consentimiento de contacto comercial desactivado el ${timestamp}.`,
    )
  }

  return (
    <ClientPortalShell
      eyebrow="Cuenta del cliente"
      title="Mi perfil"
      subtitle="Administra tu garaje digital para filtrar el catálogo en un clic y gestiona tus preferencias de comunicación."
    >
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Columna principal: Garaje digital «Mis vehículos» */}
        <section
          aria-labelledby="mis-vehiculos-heading"
          className="space-y-5 rounded-3xl border border-brand-silver/30 bg-brand-white p-6 shadow-sm lg:col-span-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-silver/20 pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-primary/10 text-brand-primary">
                <Car className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="mis-vehiculos-heading"
                  className="text-base font-bold text-brand-black"
                >
                  Mis vehículos ({savedVehicles.length})
                </h2>
                <p className="text-xs text-brand-black/65">
                  Guarda tus carros para buscar repuestos compatibles al
                  instante.
                </p>
              </div>
            </div>

            <div className="px-1">
              <button
                type="button"
                onClick={() => {
                  setShowAddForm((prev) => !prev)
                  setVehicleErrors({})
                }}
                className="inline-flex -skew-x-12 items-center justify-center rounded-md bg-brand-primary px-4 py-2 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
              >
                <span className="inline-flex skew-x-12 items-center gap-1.5">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Agregar vehículo
                </span>
              </button>
            </div>
          </div>

          {showAddForm ? (
            <form
              onSubmit={handleAddVehicle}
              noValidate
              className="space-y-4 rounded-2xl border border-brand-secondary/35 bg-brand-secondary/5 p-5"
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="veh-brand"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                  >
                    Marca *
                  </label>
                  <input
                    id="veh-brand"
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Ej. Toyota"
                    className="w-full rounded-xl border border-brand-silver/45 bg-brand-white px-3.5 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:outline-none"
                  />
                  {vehicleErrors.brand ? (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-brand-primary"
                    >
                      {vehicleErrors.brand}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="veh-model"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                  >
                    Modelo *
                  </label>
                  <input
                    id="veh-model"
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="Ej. Corolla"
                    className="w-full rounded-xl border border-brand-silver/45 bg-brand-white px-3.5 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:outline-none"
                  />
                  {vehicleErrors.model ? (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-brand-primary"
                    >
                      {vehicleErrors.model}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="veh-year"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                  >
                    Año *
                  </label>
                  <input
                    id="veh-year"
                    type="number"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="Ej. 2015"
                    className="w-full rounded-xl border border-brand-silver/45 bg-brand-white px-3.5 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:outline-none"
                  />
                  {vehicleErrors.year ? (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-brand-primary"
                    >
                      {vehicleErrors.year}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="veh-engine"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                  >
                    Motorización
                  </label>
                  <input
                    id="veh-engine"
                    type="text"
                    value={engine}
                    onChange={(e) => setEngine(e.target.value)}
                    placeholder="Ej. 1.6L"
                    className="w-full rounded-xl border border-brand-silver/45 bg-brand-white px-3.5 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="veh-plate"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                  >
                    Placa
                  </label>
                  <input
                    id="veh-plate"
                    type="text"
                    value={plate}
                    onChange={(e) => setPlate(e.target.value)}
                    placeholder="Ej. AB123CD"
                    className="w-full rounded-xl border border-brand-silver/45 bg-brand-white px-3.5 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="veh-alias"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-brand-black"
                  >
                    Alias
                  </label>
                  <input
                    id="veh-alias"
                    type="text"
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="Ej. Carro diario"
                    className="w-full rounded-xl border border-brand-silver/45 bg-brand-white px-3.5 py-2.5 text-sm text-brand-black focus:border-brand-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="submit"
                  className="rounded-full bg-brand-primary px-5 py-2 text-xs font-bold uppercase tracking-wider text-brand-white shadow-sm transition-colors hover:bg-brand-primary-hover"
                >
                  Guardar
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded-full border border-brand-silver/50 bg-brand-white px-5 py-2 text-xs font-bold uppercase tracking-wider text-brand-black transition-colors hover:border-brand-black"
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : null}

          {savedVehicles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-brand-silver/50 p-8 text-center">
              <Car
                className="mx-auto h-8 w-8 text-brand-silver"
                aria-hidden="true"
              />
              <p className="mt-2 text-xs text-brand-black/70">
                Aún no tienes vehículos guardados. Agrega uno para filtrar el
                catálogo rápidamente.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {savedVehicles.map((vehicle) => (
                <article
                  key={vehicle.publicId}
                  className="group flex flex-col justify-between gap-3 rounded-2xl border border-brand-silver/30 bg-brand-white p-4 shadow-sm transition-all hover:border-brand-primary/40 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-brand-black">
                        {vehicle.alias}
                      </p>
                      <p className="text-xs font-medium text-brand-black/70">
                        {vehicle.brand} {vehicle.model} {vehicle.year}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="rounded-full bg-brand-secondary/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-secondary">
                          {vehicle.engine}
                        </span>
                        {vehicle.plate ? (
                          <span className="rounded-full bg-brand-silver/15 px-2.5 py-0.5 text-[11px] font-semibold text-brand-black/75">
                            Placa {vehicle.plate}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label={`Eliminar vehículo ${vehicle.alias}`}
                      onClick={() => removeSavedVehicle(vehicle.publicId)}
                      className="-mr-1 -mt-1 rounded-full p-1.5 text-brand-silver transition-colors hover:bg-brand-primary/10 hover:text-brand-primary"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="border-t border-brand-silver/20 pt-2.5">
                    <Link
                      to="/catalogo"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-secondary transition-colors hover:text-brand-primary"
                    >
                      <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      Usar en el catálogo
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Columna derecha: Resumen de cuenta + Permiso de contacto comercial */}
        <div className="space-y-5 lg:col-span-4">
          {session ? (
            <section className="overflow-hidden rounded-3xl border border-brand-silver/30 bg-brand-white shadow-sm">
              <div
                className="px-5 py-4 text-brand-white"
                style={{
                  backgroundImage:
                    'linear-gradient(135deg, var(--brand-primary) 0%, var(--brand-black) 100%)',
                }}
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-white/15 text-brand-white">
                    <User className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold">
                      {session.fullName}
                    </h2>
                    <p className="truncate text-xs text-brand-white/75">
                      Cliente Karsys
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 p-5 text-xs">
                <p className="flex items-center gap-2 text-brand-black/80">
                  <Mail
                    className="h-4 w-4 shrink-0 text-brand-secondary"
                    aria-hidden="true"
                  />
                  <span className="truncate">{session.email}</span>
                </p>
                <p className="flex items-center gap-2 text-brand-black/80">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-brand-secondary"
                    aria-hidden="true"
                  />
                  <span>
                    {session.hasCreditAccount
                      ? 'Cuenta con línea de crédito activa'
                      : 'Cuenta estándar verificada'}
                  </span>
                </p>
              </div>
            </section>
          ) : null}

          {/* Permiso de contacto comercial (CU-27, RN-16, UT-SC-008) */}
          <section
            aria-labelledby="permiso-contacto-heading"
            className="space-y-3.5 rounded-3xl border border-brand-silver/30 bg-brand-white p-5 shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-secondary/10 text-brand-secondary">
                <Bell className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2
                id="permiso-contacto-heading"
                className="text-sm font-bold text-brand-black"
              >
                Permiso de contacto comercial
              </h2>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-brand-silver/10 p-3.5 text-sm">
              <input
                type="checkbox"
                checked={session?.contactPermission ?? false}
                onChange={(e) => handleTogglePermission(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand-primary"
              />
              <span className="text-xs leading-relaxed text-brand-black/85">
                Autorizo a <strong>Karsys</strong> a enviarme promociones
                vigentes y avisos comerciales de repuestos compatibles con mis
                vehículos guardados. Puedes activar o revocar este permiso en
                cualquier momento.
              </span>
            </label>

            {permissionNotice ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-2xl border border-brand-secondary/35 bg-brand-secondary/10 px-3.5 py-2.5 text-xs font-semibold text-brand-secondary"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{permissionNotice}</span>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </ClientPortalShell>
  )
}
