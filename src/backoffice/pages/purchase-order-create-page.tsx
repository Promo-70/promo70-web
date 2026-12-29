import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  listBackendProducts,
  type BackendProduct,
} from '../../common/api/domains/catalog-api'
import {
  fetchCurrencies,
  fetchSuppliers,
  issuePurchaseOrder,
  type BackendCurrency,
  type BackendSupplier,
} from '../../common/api/domains/purchasing-api'
import {
  GraphQLRequestError,
  toHomologatedAppError,
} from '../../common/api/graphql-client'
import {
  SearchableCombobox,
  type SearchableComboboxOption,
} from '../../common/components/searchable-combobox'
import {
  convertUsdToVes,
  formatUsd,
  formatVes,
} from '../../common/utils/currency'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeAuth } from '../components/backoffice-auth-store'

interface PreloadedSuggestionLine {
  productPublicId: string
  internalSku: string
  productName: string
  orderedQty: string
}

interface RepeatOrderLine {
  productId: string
  fallbackSku?: string
  fallbackName?: string
  orderedQty: string
  unitCostUsd: string
}

interface NewPurchaseOrderLocationState {
  preferredSupplierId?: string | null
  preferredCurrencyId?: string | null
  lines?: ReadonlyArray<PreloadedSuggestionLine>
  repeatOrderLines?: ReadonlyArray<RepeatOrderLine>
}

interface DraftLine {
  rowId: string
  productId: string
  productPublicId?: string
  fallbackSku?: string
  fallbackName?: string
  orderedQty: string
  unitCostUsd: string
}

type FieldErrorKey =
  | 'supplierId'
  | 'currencyId'
  | 'justification'
  | 'lines'
  | 'productId'
  | 'orderedQty'
  | 'unitCostUsd'

type FieldErrors = Partial<Record<FieldErrorKey, string>>

interface RowErrorFlags {
  productId?: boolean
  orderedQty?: boolean
  unitCostUsd?: boolean
}

type RowErrorsMap = Record<string, RowErrorFlags>

const VALIDATION_FIELD_MESSAGES: Record<FieldErrorKey, string> = {
  supplierId: 'Selecciona un proveedor activo válido.',
  currencyId: 'Selecciona una moneda válida para la orden.',
  justification: 'La justificación no puede superar los 2.000 caracteres.',
  lines: 'Agrega al menos un repuesto a la orden de compra.',
  productId:
    'Verifica que cada repuesto esté activo y no esté repetido en la orden.',
  orderedQty:
    'La cantidad debe ser mayor que cero y tener máximo 3 decimales.',
  unitCostUsd:
    'El costo unitario debe ser mayor que cero y tener máximo 2 decimales.',
}

function isPositiveDecimal(value: string, maxDecimals: number): boolean {
  const trimmed = value.trim()
  if (!trimmed) {
    return false
  }
  const regex = new RegExp(`^\\d+(\\.\\d{1,${maxDecimals}})?$`)
  if (!regex.test(trimmed)) {
    return false
  }
  return Number(trimmed) > 0
}

function parseLineSubtotalCents(qty: string, unitCostUsd: string): number {
  const q = Number(qty)
  const c = Number(unitCostUsd)
  if (!Number.isFinite(q) || !Number.isFinite(c) || q <= 0 || c <= 0) {
    return 0
  }
  return Math.round(q * c * 100)
}

/**
 * Constructor multiproducto de Nueva Orden de Compra (/admin/inventario/compras/nueva).
 */
export function PurchaseOrderCreatePage() {
  const { accessToken, bcvRate } = useBackofficeAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const preloadedState = (location.state ?? null) as NewPurchaseOrderLocationState | null

  // Identificador idempotente estable durante reintentos del mismo borrador
  const draftPublicIdRef = useRef<string>(generateUuidV7())

  const [suppliers, setSuppliers] = useState<BackendSupplier[]>([])
  const [currencies, setCurrencies] = useState<BackendCurrency[]>([])
  const [products, setProducts] = useState<BackendProduct[]>([])
  const [isLoadingData, setIsLoadingData] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [supplierId, setSupplierId] = useState('')
  const [currencyId, setCurrencyId] = useState('')
  const [justification, setJustification] = useState('')
  const [lines, setLines] = useState<DraftLine[]>([])

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [rowErrors, setRowErrors] = useState<RowErrorsMap>({})

  useEffect(() => {
    if (!accessToken) {
      setIsLoadingData(false)
      setLoadError('Inicia sesión para emitir una orden de compra.')
      return
    }

    const controller = new AbortController()
    setIsLoadingData(true)
    setLoadError(null)

    Promise.all([
      fetchSuppliers({ accessToken, take: 100, signal: controller.signal }),
      fetchCurrencies({
        accessToken,
        onlyActive: true,
        take: 20,
        signal: controller.signal,
      }),
      listBackendProducts(
        { filter: { isActive: true }, take: 500 },
        accessToken,
      ),
    ])
      .then(([loadedSuppliers, loadedCurrencies, loadedProducts]) => {
        if (controller.signal.aborted) {
          return
        }

        const activeSuppliers = loadedSuppliers.filter((s) => s.isActive)
        const activeProducts = loadedProducts.filter((p) => p.isActive)

        setSuppliers(activeSuppliers)
        setCurrencies(loadedCurrencies)
        setProducts(activeProducts)

        const preloadedSupplier = preloadedState?.preferredSupplierId
          ? activeSuppliers.find(
              (s) => s.id === preloadedState.preferredSupplierId,
            )
          : undefined
        setSupplierId(
          preloadedSupplier?.id ?? activeSuppliers[0]?.id ?? '',
        )

        const preloadedCurrency = preloadedState?.preferredCurrencyId
          ? loadedCurrencies.find(
              (c) => c.id === preloadedState.preferredCurrencyId,
            )
          : undefined
        const baseCurrency =
          preloadedCurrency ??
          loadedCurrencies.find((c) => c.code === 'USD') ??
          loadedCurrencies.find((c) => c.isBase) ??
          loadedCurrencies[0]
        setCurrencyId(baseCurrency?.id ?? '')

        // Garantiza un UUIDv7 nuevo siempre que se precarga o repite una orden
        draftPublicIdRef.current = generateUuidV7()

        if (
          preloadedState?.repeatOrderLines &&
          preloadedState.repeatOrderLines.length > 0
        ) {
          const activeProductIds = new Set(activeProducts.map((p) => p.id))
          setLines(
            preloadedState.repeatOrderLines.map((item) => ({
              rowId: generateUuidV7(),
              productId: activeProductIds.has(item.productId)
                ? item.productId
                : '',
              fallbackSku: item.fallbackSku,
              fallbackName: item.fallbackName,
              orderedQty: item.orderedQty,
              unitCostUsd: item.unitCostUsd
                ? Number(item.unitCostUsd).toFixed(2)
                : '',
            })),
          )
        } else if (preloadedState?.lines && preloadedState.lines.length > 0) {
          const productByPublicId = new Map(
            activeProducts.map((p) => [p.publicId, p]),
          )
          setLines(
            preloadedState.lines.map((item) => {
              const matched = productByPublicId.get(item.productPublicId)
              return {
                rowId: generateUuidV7(),
                productId: matched?.id ?? '',
                productPublicId: item.productPublicId,
                fallbackSku: item.internalSku,
                fallbackName: item.productName,
                orderedQty: item.orderedQty,
                unitCostUsd: matched?.costUsd
                  ? Number(matched.costUsd).toFixed(2)
                  : '',
              }
            }),
          )
          setJustification('Reposición por debajo del punto de pedido')
        } else {
          setLines([
            {
              rowId: generateUuidV7(),
              productId: '',
              orderedQty: '1',
              unitCostUsd: '',
            },
          ])
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        const appError = toHomologatedAppError(
          error,
          'No se pudieron cargar los datos necesarios para crear la orden.',
        )
        setLoadError(appError.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingData(false)
        }
      })

    return () => {
      controller.abort()
    }
  }, [accessToken, preloadedState])

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === supplierId) ?? null,
    [suppliers, supplierId],
  )

  const selectedCurrency = useMemo(
    () => currencies.find((c) => c.id === currencyId) ?? null,
    [currencies, currencyId],
  )
  const selectedCurrencyCode = selectedCurrency?.code ?? 'USD'

  const supplierOptions = useMemo<SearchableComboboxOption[]>(
    () =>
      suppliers.map((sup) => {
        const meta: string[] = []
        if (sup.taxId) {
          meta.push(sup.taxId)
        }
        if (sup.supplierLeadTimeDays != null) {
          meta.push(`Entrega: ${sup.supplierLeadTimeDays} días`)
        }
        return {
          id: sup.id,
          label: sup.name,
          sublabel: meta.length > 0 ? meta.join(' · ') : undefined,
        }
      }),
    [suppliers],
  )

  const productById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  )

  const buildProductOptionsForRow = (
    currentRowId: string,
  ): SearchableComboboxOption[] => {
    const usedInOtherRows = new Set<string>()
    for (const line of lines) {
      if (line.rowId !== currentRowId && line.productId) {
        usedInOtherRows.add(line.productId)
      }
    }
    return products.map((product) => {
      const isDuplicate = usedInOtherRows.has(product.id)
      return {
        id: product.id,
        label: `${product.internalSku} · ${product.name}`,
        sublabel: product.oemCode ? `OEM: ${product.oemCode}` : undefined,
        disabled: isDuplicate,
        disabledHint: isDuplicate ? 'Ya agregado' : undefined,
      }
    })
  }

  const totals = useMemo(() => {
    let totalUnits = 0
    let totalCents = 0
    for (const line of lines) {
      const q = Number(line.orderedQty)
      if (Number.isFinite(q) && q > 0) {
        totalUnits += q
      }
      totalCents += parseLineSubtotalCents(line.orderedQty, line.unitCostUsd)
    }
    return {
      itemsCount: lines.length,
      totalUnits: Number(totalUnits.toFixed(3)),
      totalUsd: (totalCents / 100).toFixed(2),
    }
  }, [lines])

  const handleAddLine = () => {
    setFieldErrors((prev) => ({ ...prev, lines: undefined }))
    setLines((prev) => [
      ...prev,
      {
        rowId: generateUuidV7(),
        productId: '',
        orderedQty: '1',
        unitCostUsd: '',
      },
    ])
  }

  const handleProductChange = (rowId: string, nextProductId: string) => {
    const product = productById.get(nextProductId)
    setFieldErrors((prev) => ({ ...prev, productId: undefined }))
    setRowErrors((prev) => {
      const current = prev[rowId]
      if (!current?.productId) {
        return prev
      }
      const next = { ...prev }
      next[rowId] = { ...current, productId: false }
      return next
    })
    setLines((prev) =>
      prev.map((line) =>
        line.rowId === rowId
          ? {
              ...line,
              productId: nextProductId,
              unitCostUsd:
                product && Number(product.costUsd) > 0
                  ? Number(product.costUsd).toFixed(2)
                  : line.unitCostUsd,
            }
          : line,
      ),
    )
  }

  const handleLinePatch = (
    rowId: string,
    patch: Partial<Pick<DraftLine, 'orderedQty' | 'unitCostUsd'>>,
  ) => {
    if (patch.orderedQty !== undefined) {
      setFieldErrors((prev) => ({ ...prev, orderedQty: undefined }))
      setRowErrors((prev) => {
        const current = prev[rowId]
        if (!current?.orderedQty) {
          return prev
        }
        return { ...prev, [rowId]: { ...current, orderedQty: false } }
      })
    }
    if (patch.unitCostUsd !== undefined) {
      setFieldErrors((prev) => ({ ...prev, unitCostUsd: undefined }))
      setRowErrors((prev) => {
        const current = prev[rowId]
        if (!current?.unitCostUsd) {
          return prev
        }
        return { ...prev, [rowId]: { ...current, unitCostUsd: false } }
      })
    }
    setLines((prev) =>
      prev.map((line) => (line.rowId === rowId ? { ...line, ...patch } : line)),
    )
  }

  const handleRemoveLine = (rowId: string) => {
    setLines((prev) => prev.filter((line) => line.rowId !== rowId))
    setRowErrors((prev) => {
      if (!(rowId in prev)) {
        return prev
      }
      const next = { ...prev }
      delete next[rowId]
      return next
    })
  }

  const validateForm = (): { errors: FieldErrors; rows: RowErrorsMap } => {
    const errors: FieldErrors = {}
    const rows: RowErrorsMap = {}

    if (!supplierId) {
      errors.supplierId = VALIDATION_FIELD_MESSAGES.supplierId
    }
    if (!currencyId) {
      errors.currencyId = VALIDATION_FIELD_MESSAGES.currencyId
    }
    if (justification.trim().length > 2000) {
      errors.justification = VALIDATION_FIELD_MESSAGES.justification
    }
    if (lines.length === 0) {
      errors.lines = VALIDATION_FIELD_MESSAGES.lines
      return { errors, rows }
    }

    const seen = new Set<string>()
    for (const line of lines) {
      const rowErr: RowErrorFlags = {}
      if (!line.productId || seen.has(line.productId)) {
        errors.productId = VALIDATION_FIELD_MESSAGES.productId
        rowErr.productId = true
      } else {
        seen.add(line.productId)
      }
      if (!isPositiveDecimal(line.orderedQty, 3)) {
        errors.orderedQty = VALIDATION_FIELD_MESSAGES.orderedQty
        rowErr.orderedQty = true
      }
      if (!isPositiveDecimal(line.unitCostUsd, 2)) {
        errors.unitCostUsd = VALIDATION_FIELD_MESSAGES.unitCostUsd
        rowErr.unitCostUsd = true
      }
      if (rowErr.productId || rowErr.orderedQty || rowErr.unitCostUsd) {
        rows[line.rowId] = rowErr
      }
    }
    return { errors, rows }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!accessToken) {
      setSubmitError('Tu sesión ha expirado. Inicia sesión nuevamente.')
      return
    }

    const { errors: validationErrors, rows: validationRows } = validateForm()
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors)
      setRowErrors(validationRows)
      setSubmitError('Revisa los campos señalados antes de emitir la orden.')
      return
    }

    setFieldErrors({})
    setRowErrors({})
    setSubmitError(null)
    setIsSubmitting(true)

    try {
      const issued = await issuePurchaseOrder({
        accessToken,
        input: {
          publicId: draftPublicIdRef.current,
          supplierId,
          currencyId,
          justification: justification.trim() || null,
          lines: lines.map((line) => ({
            productId: line.productId,
            orderedQty: line.orderedQty.trim(),
            unitCostUsd: Number(line.unitCostUsd).toFixed(2),
          })),
        },
      })

      draftPublicIdRef.current = generateUuidV7()
      navigate('/admin/inventario/compras', {
        replace: true,
        state: {
          createdOrderPublicId: issued.publicId,
          createdOrderNumber: issued.orderNumber,
        },
      })
    } catch (error: unknown) {
      if (error instanceof GraphQLRequestError) {
        const field = error.details?.field
        if (
          field &&
          field in VALIDATION_FIELD_MESSAGES
        ) {
          const typedField = field as FieldErrorKey
          setFieldErrors({
            [typedField]: VALIDATION_FIELD_MESSAGES[typedField],
          })
          setSubmitError(VALIDATION_FIELD_MESSAGES[typedField])
          return
        }
        if (error.code === 'CONFLICT') {
          setSubmitError(
            'Esta orden ya fue enviada con datos distintos. Recarga la página o verifica el historial antes de reintentar.',
          )
          return
        }
      }
      const appError = toHomologatedAppError(
        error,
        'No se pudo emitir la orden de compra. Intenta nuevamente.',
      )
      setSubmitError(appError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="w-full space-y-5">
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => navigate('/admin/inventario/compras')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-[#7A1622]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Volver a Compras</span>
        </button>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Nueva Orden de Compra
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Registra una solicitud de compra multiproducto que quedará
              pendiente de aprobación antes de mover inventario.
            </p>
          </div>

          <span className="rounded-full bg-slate-200/80 px-3 py-1 text-xs font-semibold text-slate-700">
            {totals.itemsCount} {totals.itemsCount === 1 ? 'ítem' : 'ítems'} ·{' '}
            {totals.totalUnits} {totals.totalUnits === 1 ? 'ud' : 'uds'}
          </span>
        </div>
      </div>

      {isLoadingData ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-xs text-slate-600 shadow-sm">
          <Loader2 className="h-4 w-4 animate-spin text-[#7A1622]" />
          <span>Cargando proveedores, monedas y catálogo activo...</span>
        </div>
      ) : loadError ? (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="grid gap-3 text-xs md:grid-cols-12">
            <div className="space-y-1 md:col-span-5">
              <span className="block font-semibold text-slate-700">
                Proveedor *
              </span>
              <SearchableCombobox
                options={supplierOptions}
                value={supplierId}
                onChange={(nextId) => {
                  setSupplierId(nextId)
                  setFieldErrors((prev) => ({
                    ...prev,
                    supplierId: undefined,
                  }))
                }}
                placeholder="Buscar o seleccionar proveedor..."
                ariaLabel="Seleccionar proveedor"
                emptyText="No se encontraron proveedores."
                hasError={Boolean(fieldErrors.supplierId)}
              />
              {fieldErrors.supplierId && (
                <p className="text-[11px] font-medium text-red-600">
                  {fieldErrors.supplierId}
                </p>
              )}
            </div>

            <label className="block space-y-1 md:col-span-2">
              <span className="font-semibold text-slate-700">Moneda *</span>
              <select
                value={currencyId}
                onChange={(e) => {
                  setCurrencyId(e.target.value)
                  setFieldErrors((prev) => ({
                    ...prev,
                    currencyId: undefined,
                  }))
                }}
                aria-invalid={Boolean(fieldErrors.currencyId)}
                className={`w-full rounded-lg border bg-white px-3 py-2 text-slate-900 ${
                  fieldErrors.currencyId
                    ? 'border-red-400 focus:outline-red-500'
                    : 'border-slate-300'
                }`}
              >
                <option value="">Seleccionar...</option>
                {currencies.map((currency) => (
                  <option key={currency.id} value={currency.id}>
                    {currency.code} ({currency.symbol})
                  </option>
                ))}
              </select>
              {fieldErrors.currencyId && (
                <p className="text-[11px] font-medium text-red-600">
                  {fieldErrors.currencyId}
                </p>
              )}
            </label>

            <label className="block space-y-1 md:col-span-5">
              <span className="font-semibold text-slate-700">
                Justificación / Motivo de la orden
              </span>
              <input
                type="text"
                maxLength={2000}
                value={justification}
                onChange={(e) => {
                  setJustification(e.target.value)
                  setFieldErrors((prev) => ({
                    ...prev,
                    justification: undefined,
                  }))
                }}
                placeholder="Ej. Reposición por debajo del punto de pedido"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              />
              {fieldErrors.justification && (
                <p className="text-[11px] font-medium text-red-600">
                  {fieldErrors.justification}
                </p>
              )}
            </label>
          </div>

          {selectedSupplier && (
            <div className="grid gap-2 rounded-xl border border-slate-200 bg-[#F8F9FA] px-4 py-2.5 text-[11px] text-slate-700 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <span className="font-semibold text-slate-500">RIF: </span>
                <span className="font-mono font-semibold text-slate-900">
                  {selectedSupplier.taxId ?? 'No registrado'}
                </span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">
                  Tiempo de entrega:{' '}
                </span>
                <span className="font-semibold text-slate-900">
                  {selectedSupplier.supplierLeadTimeDays != null
                    ? `${selectedSupplier.supplierLeadTimeDays} días`
                    : 'No especificado'}
                </span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Contacto: </span>
                <span className="text-slate-900">
                  {selectedSupplier.phone ??
                    selectedSupplier.email ??
                    'No registrado'}
                </span>
              </div>
              <div className="sm:col-span-2 lg:col-span-1">
                <span className="font-semibold text-slate-500">
                  Condiciones:{' '}
                </span>
                <span className="text-slate-900">
                  {selectedSupplier.supplierConditions?.trim() ||
                    'Sin condiciones registradas'}
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Repuestos solicitados
            </h2>

            <button
              type="button"
              onClick={handleAddLine}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B7D72]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Agregar repuesto</span>
            </button>
          </div>

          {(fieldErrors.lines ||
            fieldErrors.productId ||
            fieldErrors.orderedQty ||
            fieldErrors.unitCostUsd) && (
            <div className="space-y-0.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
              {fieldErrors.lines && <p>{fieldErrors.lines}</p>}
              {fieldErrors.productId && <p>{fieldErrors.productId}</p>}
              {fieldErrors.orderedQty && <p>{fieldErrors.orderedQty}</p>}
              {fieldErrors.unitCostUsd && <p>{fieldErrors.unitCostUsd}</p>}
            </div>
          )}

          <div className="max-h-[340px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-200">
            <table className="w-full table-fixed divide-y divide-slate-200 text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-[50%] px-3 py-2">Repuesto</th>
                  <th className="w-[14%] px-3 py-2 text-right">Cantidad</th>
                  <th className="w-[16%] px-3 py-2 text-right">
                    Costo Unit. ({selectedCurrencyCode})
                  </th>
                  <th className="w-[13%] px-3 py-2 text-right">Subtotal</th>
                  <th className="w-[7%] px-2 py-2 text-center">Quitar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {lines.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-xs text-slate-500"
                    >
                      Agrega al menos un repuesto para emitir la orden de
                      compra.
                    </td>
                  </tr>
                ) : (
                  lines.map((line) => {
                    const rowSubtotalUsd = (
                      parseLineSubtotalCents(
                        line.orderedQty,
                        line.unitCostUsd,
                      ) / 100
                    ).toFixed(2)
                    const rowErr = rowErrors[line.rowId]
                    const productOptions = buildProductOptionsForRow(line.rowId)

                    return (
                      <tr key={line.rowId} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2">
                          <SearchableCombobox
                            options={productOptions}
                            value={line.productId}
                            onChange={(nextProductId) =>
                              handleProductChange(line.rowId, nextProductId)
                            }
                            placeholder={
                              line.fallbackSku
                                ? `${line.fallbackSku} · ${line.fallbackName ?? 'Seleccionar repuesto'}`
                                : 'Buscar o seleccionar repuesto...'
                            }
                            ariaLabel="Buscar o seleccionar repuesto"
                            emptyText="No se encontraron repuestos."
                            hasError={Boolean(rowErr?.productId)}
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            min="0.001"
                            step="any"
                            aria-label="Cantidad solicitada"
                            aria-invalid={Boolean(rowErr?.orderedQty)}
                            value={line.orderedQty}
                            onChange={(e) =>
                              handleLinePatch(line.rowId, {
                                orderedQty: e.target.value,
                              })
                            }
                            className={`w-full rounded-lg border bg-white px-2 py-1.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 focus:outline-none focus:ring-2 ${
                              rowErr?.orderedQty
                                ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                                : 'border-slate-300 focus:border-[#7A1622] focus:ring-[#7A1622]/15'
                            }`}
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            aria-label="Costo unitario USD"
                            aria-invalid={Boolean(rowErr?.unitCostUsd)}
                            value={line.unitCostUsd}
                            onChange={(e) =>
                              handleLinePatch(line.rowId, {
                                unitCostUsd: e.target.value,
                              })
                            }
                            className={`w-full rounded-lg border bg-white px-2 py-1.5 text-right font-mono text-xs tabular-nums text-slate-900 focus:outline-none focus:ring-2 ${
                              rowErr?.unitCostUsd
                                ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                                : 'border-slate-300 focus:border-[#7A1622] focus:ring-[#7A1622]/15'
                            }`}
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-slate-900">
                          {formatUsd(rowSubtotalUsd)}
                        </td>
                        <td className="px-2 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(line.rowId)}
                            aria-label="Quitar fila"
                            className="inline-flex rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3">
            <div className="space-y-0.5 text-xs">
              <p className="text-slate-500">
                Total estimado antes de aprobación
              </p>
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-base font-bold text-slate-900">
                  {formatUsd(totals.totalUsd)}
                </span>
                <span className="font-mono text-xs font-semibold text-[#0D9488]">
                  Equivalente BCV:{' '}
                  {formatVes(convertUsdToVes(totals.totalUsd, bcvRate.rate))}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/admin/inventario/compras')}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#7A1622] px-5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                <span>
                  {isSubmitting ? 'Emitiendo...' : 'Emitir Orden de Compra'}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  )
}
