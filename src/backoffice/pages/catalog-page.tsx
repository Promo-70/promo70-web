import {
  GitCompare,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import {
  convertUsdToVes,
  formatUsd,
  formatVes,
} from '../../common/utils/currency'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import type {
  CatalogProduct,
  EquivalenceType,
  ProductEquivalence,
  ProductGama,
} from '../types/operations'

interface ProductFormState {
  sku: string
  name: string
  brand: string
  gama: ProductGama
  oemCode: string
  costUsd: string
  marginPercent: number
  priceUsd: string
  isActive: boolean
  isKit: boolean
  kitComponentsText: string
  hasDeterminantVariable: boolean
  determinantVariableName: string
  determinantVariableValue: string
  equivalences: ProductEquivalence[]
  warehouseLocation: string
  stockAvailable: number
  compatibleVehicles: string
}

function createEmptyFormState(): ProductFormState {
  return {
    sku: '',
    name: '',
    brand: '',
    gama: 'OEM',
    oemCode: '',
    costUsd: '0.00',
    marginPercent: 30,
    priceUsd: '0.00',
    isActive: true,
    isKit: false,
    kitComponentsText: '',
    hasDeterminantVariable: false,
    determinantVariableName: '',
    determinantVariableValue: '',
    equivalences: [],
    warehouseLocation: 'Almacén A · Pasillo 01 · Estante A · Nivel 1',
    stockAvailable: 0,
    compatibleVehicles: '',
  }
}

function productToFormState(product: CatalogProduct): ProductFormState {
  return {
    sku: product.sku,
    name: product.name,
    brand: product.brand,
    gama: product.gama,
    oemCode: product.oemCode,
    costUsd: product.costUsd,
    marginPercent: product.marginPercent,
    priceUsd: product.priceUsd,
    isActive: product.isActive,
    isKit: product.isKit,
    kitComponentsText: product.kitComponents.join(', '),
    hasDeterminantVariable: product.hasDeterminantVariable,
    determinantVariableName: product.determinantVariableName ?? '',
    determinantVariableValue: product.determinantVariableValue ?? '',
    equivalences: [...product.equivalences],
    warehouseLocation: product.warehouseLocation,
    stockAvailable: product.stockAvailable,
    compatibleVehicles: product.compatibleVehicles,
  }
}

function computePriceFromMargin(costUsd: string, marginPercent: number): string {
  const cost = Number(costUsd)
  if (!Number.isFinite(cost) || cost < 0) {
    return '0.00'
  }
  return (Math.round(cost * (1 + marginPercent / 100) * 100) / 100).toFixed(2)
}

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const
type CatalogPageSize = (typeof PAGE_SIZE_OPTIONS)[number]

/**
 * Pantalla de Catálogo de Repuestos (/admin/catalogo).
 */
export function CatalogPage() {
  const { user, bcvRate, currencyMode } = useBackofficeAuth()
  const { products, upsertProduct } = useBackofficeData()
  const canEdit =
    user?.role === 'GESTOR_CATALOGO' || user?.role === 'ADMIN_SISTEMA'

  const [searchTerm, setSearchTerm] = useState('')
  const [gamaFilter, setGamaFilter] = useState<'ALL' | ProductGama>('ALL')
  const [onlyDeterminant, setOnlyDeterminant] = useState(false)
  const [onlyKits, setOnlyKits] = useState(false)
  const [pageSize, setPageSize] = useState<CatalogPageSize>(50)
  const [currentPage, setCurrentPage] = useState(1)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<ProductFormState>(() =>
    createEmptyFormState(),
  )
  const [newEqSku, setNewEqSku] = useState('')
  const [newEqBrand, setNewEqBrand] = useState('')
  const [newEqType, setNewEqType] = useState<EquivalenceType>('Directo')
  const [auditNotice, setAuditNotice] = useState<string | null>(null)

  const filteredProducts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    return products.filter((product) => {
      if (gamaFilter !== 'ALL' && product.gama !== gamaFilter) {
        return false
      }
      if (onlyDeterminant && !product.hasDeterminantVariable) {
        return false
      }
      if (onlyKits && !product.isKit) {
        return false
      }
      if (!query) {
        return true
      }
      return (
        product.sku.toLowerCase().includes(query) ||
        product.name.toLowerCase().includes(query) ||
        product.oemCode.toLowerCase().includes(query) ||
        product.brand.toLowerCase().includes(query) ||
        product.compatibleVehicles.toLowerCase().includes(query)
      )
    })
  }, [products, searchTerm, gamaFilter, onlyDeterminant, onlyKits])

  const totalCatalogCount = filteredProducts.length
  const totalPages = Math.max(1, Math.ceil(totalCatalogCount / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const pageStartIndex = (safeCurrentPage - 1) * pageSize
  const paginatedProducts = useMemo(
    () => filteredProducts.slice(pageStartIndex, pageStartIndex + pageSize),
    [filteredProducts, pageStartIndex, pageSize],
  )
  const showingFrom = totalCatalogCount === 0 ? 0 : pageStartIndex + 1
  const showingTo = Math.min(pageStartIndex + pageSize, totalCatalogCount)

  const openCreateModal = () => {
    setEditingId(null)
    setForm(createEmptyFormState())
    setNewEqSku('')
    setNewEqBrand('')
    setModalOpen(true)
  }

  const openEditModal = (product: CatalogProduct) => {
    setEditingId(product.id)
    setForm(productToFormState(product))
    setNewEqSku('')
    setNewEqBrand('')
    setModalOpen(true)
  }

  const handleAddEquivalence = () => {
    if (!newEqSku.trim() || !newEqBrand.trim()) {
      return
    }
    setForm((prev) => ({
      ...prev,
      equivalences: [
        ...prev.equivalences,
        {
          sku: newEqSku.trim().toUpperCase(),
          brand: newEqBrand.trim(),
          type: newEqType,
        },
      ],
    }))
    setNewEqSku('')
    setNewEqBrand('')
  }

  const handleRemoveEquivalence = (index: number) => {
    setForm((prev) => ({
      ...prev,
      equivalences: prev.equivalences.filter((_, idx) => idx !== index),
    }))
  }

  const handleSaveProduct = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canEdit || !form.sku.trim() || !form.name.trim()) {
      return
    }

    const kitComponents = form.isKit
      ? form.kitComponentsText
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      : []

    const nextProduct: CatalogProduct = {
      id: editingId ?? generateUuidV7(),
      sku: form.sku.trim().toUpperCase(),
      name: form.name.trim(),
      brand: form.brand.trim() || 'Genérica',
      gama: form.gama,
      oemCode: form.oemCode.trim() || 'N/A',
      costUsd: Number(form.costUsd || 0).toFixed(2),
      marginPercent: form.marginPercent,
      priceUsd: Number(form.priceUsd || 0).toFixed(2),
      isActive: form.isActive,
      isKit: form.isKit,
      kitComponents,
      hasDeterminantVariable: form.hasDeterminantVariable,
      determinantVariableName: form.hasDeterminantVariable
        ? form.determinantVariableName.trim()
        : undefined,
      determinantVariableValue: form.hasDeterminantVariable
        ? form.determinantVariableValue.trim()
        : undefined,
      equivalences: form.equivalences,
      warehouseLocation: form.warehouseLocation.trim(),
      stockAvailable: form.stockAvailable,
      compatibleVehicles: form.compatibleVehicles.trim(),
    }

    upsertProduct(nextProduct, Boolean(editingId))
    setAuditNotice(
      editingId
        ? `Cambio registrado en AuditLog para SKU ${nextProduct.sku} (${user?.email ?? 'sistema'}).`
        : `Nuevo SKU ${nextProduct.sku} creado y registrado en AuditLog.`,
    )

    setModalOpen(false)
  }

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Catálogo de Repuestos
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Gestión de precios, márgenes, especificaciones técnicas y
            equivalencias cruzadas.
          </p>
        </div>

        {canEdit ? (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B]"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo Producto / Kit</span>
          </button>
        ) : (
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
            Modo solo lectura (RBAC)
          </span>
        )}
      </div>

      {auditNotice && (
        <div className="flex items-center justify-between rounded-xl border border-[#0D9488]/30 bg-[#0D9488]/10 px-4 py-2.5 text-xs font-medium text-[#0D9488]">
          <span>{auditNotice}</span>
          <button
            type="button"
            onClick={() => setAuditNotice(null)}
            aria-label="Cerrar notificación"
            className="rounded p-0.5 hover:bg-[#0D9488]/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Barra de búsqueda y filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => {
              setSearchTerm(event.target.value)
              setCurrentPage(1)
            }}
            placeholder="Buscar por código, OEM, repuesto, marca o vehículo..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none focus:ring-2 focus:ring-[#7A1622]/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filtrar por gama"
            value={gamaFilter}
            onChange={(event) => {
              setGamaFilter(event.target.value as 'ALL' | ProductGama)
              setCurrentPage(1)
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-[#7A1622] focus:outline-none"
          >
            <option value="ALL">Todas las gamas</option>
            <option value="OEM">OEM</option>
            <option value="Aftermarket">Aftermarket</option>
            <option value="Genérico">Genérico</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={onlyDeterminant}
              onChange={(event) => {
                setOnlyDeterminant(event.target.checked)
                setCurrentPage(1)
              }}
              className="rounded border-slate-300 text-[#7A1622] focus:ring-[#7A1622]"
            />
            <span>Con especificación técnica</span>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={onlyKits}
              onChange={(event) => {
                setOnlyKits(event.target.checked)
                setCurrentPage(1)
              }}
              className="rounded border-slate-300 text-[#7A1622] focus:ring-[#7A1622]"
            />
            <span>Solo Kits</span>
          </label>
        </div>
      </div>

      {/* Tabla de catálogo (6 columnas limpias) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="max-h-[520px] overflow-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50">
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Código / OEM</th>
                <th className="px-4 py-3">Repuesto</th>
                <th className="px-4 py-3">Gama</th>
                <th className="px-4 py-3 text-right">Costo / Margen</th>
                <th className="px-4 py-3 text-right">Precio Venta</th>
                <th className="px-4 py-3 text-right">Estado / Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {paginatedProducts.map((product) => {
                const priceVes = convertUsdToVes(
                  product.priceUsd,
                  bcvRate.rate,
                )
                const eqTooltip = product.equivalences
                  .map((eq) => `${eq.sku} (${eq.brand} · ${eq.type})`)
                  .join(', ')

                return (
                  <tr
                    key={product.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-4 py-3 align-top">
                      <p className="font-mono font-bold text-slate-900">
                        {product.sku}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        OEM: {product.oemCode}
                      </p>
                    </td>
                    <td className="max-w-md px-4 py-3 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-semibold text-slate-900">
                          {product.name}
                        </p>
                        {product.isKit && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#0D9488]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#0D9488]">
                            <Layers className="h-3 w-3" />
                            Kit ({product.kitComponents.length})
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {product.brand} · {product.compatibleVehicles}
                      </p>

                      {(product.hasDeterminantVariable ||
                        product.equivalences.length > 0) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {product.hasDeterminantVariable && (
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                              {product.determinantVariableName}:{' '}
                              {product.determinantVariableValue}
                            </span>
                          )}
                          {product.equivalences.length > 0 && (
                            <span
                              title={eqTooltip}
                              className="inline-flex cursor-help items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                            >
                              <GitCompare className="h-3 w-3 text-[#0D9488]" />
                              {product.equivalences.length}{' '}
                              {product.equivalences.length === 1
                                ? 'equivalencia'
                                : 'equivalencias'}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
                        {product.gama}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right align-top tabular-nums">
                      <p className="font-medium text-slate-800">
                        {formatUsd(product.costUsd)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        +{product.marginPercent}%
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right align-top tabular-nums">
                      {(currencyMode === 'USD' || currencyMode === 'DUAL') && (
                        <p className="font-bold text-slate-900">
                          {formatUsd(product.priceUsd)}
                        </p>
                      )}
                      {(currencyMode === 'VES' || currencyMode === 'DUAL') && (
                        <p className="text-[11px] font-semibold text-[#0D9488]">
                          {formatVes(priceVes)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right align-top">
                      <div className="inline-flex items-center justify-end gap-2">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            product.isActive
                              ? 'bg-[#0D9488]/10 text-[#0D9488]'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {product.isActive ? 'Activo' : 'Inactivo'}
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#7A1622] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#7A1622] hover:bg-[#7A1622]/5"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Editar</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}

              {paginatedProducts.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    No se encontraron productos que coincidan con los filtros.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Barra de paginación consistente con Punto de Venta */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <span>
            Mostrando{' '}
            <strong className="text-slate-900">
              {showingFrom}–{showingTo}
            </strong>{' '}
            de <strong className="text-slate-900">{totalCatalogCount}</strong>
          </span>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-medium text-slate-500">
                Mostrar:
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      setPageSize(size)
                      setCurrentPage(1)
                    }}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      pageSize === size
                        ? 'bg-[#7A1622] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeCurrentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={safeCurrentPage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Siguiente
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de creación / edición de producto y kit */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-400/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2
                id="catalog-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {editingId
                  ? `Editar Producto (${form.sku})`
                  : 'Crear Nuevo Producto o Kit'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Cerrar modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">SKU *</span>
                  <input
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, sku: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Código OEM
                  </span>
                  <input
                    type="text"
                    value={form.oemCode}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, oemCode: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700">
                  Descripción estandarizada *
                </span>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">Marca</span>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, brand: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">Gama</span>
                  <select
                    value={form.gama}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        gama: e.target.value as ProductGama,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  >
                    <option value="OEM">OEM</option>
                    <option value="Aftermarket">Aftermarket</option>
                    <option value="Genérico">Genérico</option>
                  </select>
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Vehículos compatibles
                  </span>
                  <input
                    type="text"
                    value={form.compatibleVehicles}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        compatibleVehicles: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Costo USD
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.costUsd}
                    onChange={(e) => {
                      const nextCost = e.target.value
                      setForm((prev) => ({
                        ...prev,
                        costUsd: nextCost,
                        priceUsd: computePriceFromMargin(
                          nextCost,
                          prev.marginPercent,
                        ),
                      }))
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Margen (%)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={form.marginPercent}
                    onChange={(e) => {
                      const nextMargin = Number(e.target.value) || 0
                      setForm((prev) => ({
                        ...prev,
                        marginPercent: nextMargin,
                        priceUsd: computePriceFromMargin(
                          prev.costUsd,
                          nextMargin,
                        ),
                      }))
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">
                    Precio Venta USD
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.priceUsd}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, priceUsd: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                </label>
              </div>

              {/* Opciones de Kit (CU-25) y Variable Determinante (RN-01) */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={form.isKit}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, isKit: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-[#7A1622]"
                  />
                  <span>Es un Kit de Mantenimiento / Conjunto (CU-25)</span>
                </label>

                {form.isKit && (
                  <input
                    type="text"
                    value={form.kitComponentsText}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        kitComponentsText: e.target.value,
                      }))
                    }
                    placeholder="SKUs componentes separados por coma (ej. FLT-ACE-968, BUJ-NGK-4P)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7A1622] focus:outline-none"
                  />
                )}

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={form.hasDeterminantVariable}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        hasDeterminantVariable: e.target.checked,
                      }))
                    }
                    className="rounded border-slate-300 text-[#7A1622]"
                  />
                  <span>Requiere Variable Técnica Determinante (RN-01)</span>
                </label>

                {form.hasDeterminantVariable && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={form.determinantVariableName}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          determinantVariableName: e.target.value,
                        }))
                      }
                      placeholder="Nombre (ej. Diámetro de disco)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7A1622] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={form.determinantVariableValue}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          determinantVariableValue: e.target.value,
                        }))
                      }
                      placeholder="Valor (ej. 275 mm con ABS)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#7A1622] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Gestor de Equivalencias (RN-02) */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-semibold text-slate-800">
                  Equivalencias y reemplazos (RN-02)
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newEqSku}
                    onChange={(e) => setNewEqSku(e.target.value)}
                    placeholder="SKU equivalente"
                    className="min-w-[130px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    value={newEqBrand}
                    onChange={(e) => setNewEqBrand(e.target.value)}
                    placeholder="Marca"
                    className="min-w-[110px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <select
                    value={newEqType}
                    onChange={(e) =>
                      setNewEqType(e.target.value as EquivalenceType)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    <option value="Directo">Directo</option>
                    <option value="Condicionado">Condicionado</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddEquivalence}
                    className="rounded-lg border border-[#0D9488] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-[#0D9488]/10"
                  >
                    Vincular
                  </button>
                </div>

                {form.equivalences.length > 0 && (
                  <ul className="space-y-1 pt-1">
                    {form.equivalences.map((eq, index) => (
                      <li
                        key={`${eq.sku}-${index}`}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <span>
                          <strong className="font-mono">{eq.sku}</strong> ·{' '}
                          {eq.brand} ({eq.type})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveEquivalence(index)}
                          aria-label="Eliminar equivalencia"
                          className="text-slate-400 hover:text-[#7A1622]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        isActive: e.target.checked,
                      }))
                    }
                    className="rounded border-slate-300 text-[#7A1622]"
                  />
                  <span>Producto activo en catálogo</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61111B]"
                  >
                    {editingId ? 'Guardar Cambios' : 'Crear Producto'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
