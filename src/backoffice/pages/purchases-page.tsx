import {
  Building2,
  CheckCircle2,
  Download,
  Eye,
  FilePlus2,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { AiStatusBadge } from '../../common/components/status-badges'
import {
  convertUsdToVes,
  formatUsd,
  formatVes,
} from '../../common/utils/currency'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import {
  ProductCombobox,
  type ProductComboboxOption,
} from '../components/product-combobox'
import { SearchableFilterCombobox } from '../components/searchable-filter-combobox'
import type {
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseSuggestion,
} from '../types/inventory-system'
import {
  extractCategoryOptions,
  extractEngineOptionsForVehicle,
  extractVehicleOptions,
  matchesCategoryFilter,
  matchesVehicleAndEngine,
} from '../utils/vehicle-filters'

type PurchasesTab = 'NUEVA_ORDEN' | 'REPOSICION_IA' | 'ORDENES' | 'PROVEEDORES'
type PoStatusFilter =
  | 'ALL'
  | 'EMITIDA'
  | 'PARCIAL'
  | 'RECIBIDA'
  | 'CANCELADA'
  | 'BORRADOR'
type PageSizeOption = 10 | 20 | 50

interface DraftOrderLine {
  id: string
  code: string
  name: string
  qty: string
  unitCostUsd: string
}

const PAYMENT_CONDITIONS: ReadonlyArray<string> = [
  'Contado / Prepago',
  'Crédito 15 días',
  'Crédito 30 días',
]

const STATUS_BADGE_MAP: Record<
  PurchaseOrder['status'],
  { label: string; className: string }
> = {
  BORRADOR: { label: 'Borrador', className: 'bg-slate-100 text-slate-700' },
  EMITIDA: {
    label: 'Emitida',
    className: 'bg-[#0D9488]/15 text-[#0D9488]',
  },
  PARCIAL: { label: 'Parcial', className: 'bg-amber-100 text-amber-800' },
  RECIBIDA: {
    label: 'Recibida',
    className: 'bg-emerald-100 text-emerald-800',
  },
  CANCELADA: { label: 'Cancelada', className: 'bg-red-100 text-red-700' },
}

function downloadPurchaseOrderHtml(order: PurchaseOrder, bcvRate: string) {
  const rowsHtml = (order.items ?? [])
    .map(
      (item) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-family:monospace;">${item.code}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${item.name}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${item.qty}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">$${item.unitCostUsd}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:bold;">$${(item.qty * Number(item.unitCostUsd || 0)).toFixed(2)}</td>
      </tr>`,
    )
    .join('')

  const totalVes = formatVes(convertUsdToVes(order.totalUsd, bcvRate))
  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${order.poNumber} - Karsys Motriz</title>
</head>
<body style="font-family:Arial,sans-serif;color:#0f172a;padding:32px;max-width:820px;margin:0 auto;">
  <div style="border-bottom:3px solid #7A1622;padding-bottom:12px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;">
    <div>
      <h1 style="margin:0;color:#7A1622;font-size:20px;">KARSYS MOTRIZ</h1>
      <p style="margin:4px 0 0;font-size:12px;color:#475569;">Orden de Compra Oficial</p>
    </div>
    <div style="text-align:right;">
      <strong style="font-size:18px;font-family:monospace;">${order.poNumber}</strong><br/>
      <span style="font-size:12px;color:#475569;">Fecha: ${order.createdAt}</span>
    </div>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:13px;margin-bottom:20px;background:#f8fafc;padding:12px;border-radius:8px;">
    <div><strong>Proveedor:</strong> ${order.supplierName}</div>
    <div><strong>RIF:</strong> ${order.supplierRif ?? 'Por confirmar'}</div>
    <div><strong>Condición de Pago:</strong> ${order.paymentCondition ?? 'Contado / Prepago'}</div>
    <div><strong>Estado:</strong> ${STATUS_BADGE_MAP[order.status].label}</div>
  </div>
  ${order.notes ? `<p style="font-size:12px;color:#334155;margin-bottom:16px;"><strong>Observaciones:</strong> ${order.notes}</p>` : ''}
  <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:20px;">
    <thead>
      <tr style="background:#f1f5f9;text-align:left;">
        <th style="padding:8px;">Código</th>
        <th style="padding:8px;">Repuesto</th>
        <th style="padding:8px;text-align:right;">Cant.</th>
        <th style="padding:8px;text-align:right;">Costo Unit.</th>
        <th style="padding:8px;text-align:right;">Subtotal</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div style="text-align:right;font-size:14px;">
    <div><strong>Total Orden (USD):</strong> ${formatUsd(order.totalUsd)}</div>
    <div style="color:#0D9488;font-size:12px;margin-top:4px;"><strong>Equivalente BCV:</strong> ${totalVes}</div>
  </div>
</body>
</html>`

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${order.poNumber}.html`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Pantalla BO-10: Compras, Proveedores y Reposición Sugerida IA (/admin/inventario/compras).
 */
export function PurchasesPage() {
  const { bcvRate } = useBackofficeAuth()
  const {
    products,
    stockRows,
    purchaseSuggestions: suggestions,
    purchaseOrders: orders,
    suppliers,
    updateSuggestionQty,
    createPurchaseOrder,
    emitPurchaseOrder,
    addSupplier,
  } = useBackofficeData()

  const [activeTab, setActiveTab] = useState<PurchasesTab>('NUEVA_ORDEN')
  const [notice, setNotice] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [vehicleFilter, setVehicleFilter] = useState('ALL')
  const [engineFilter, setEngineFilter] = useState('ALL')

  const vehicleOptions = useMemo(
    () => extractVehicleOptions(products),
    [products],
  )
  const engineOptions = useMemo(
    () => extractEngineOptionsForVehicle(products, vehicleFilter),
    [products, vehicleFilter],
  )
  const categoryOptions = useMemo(
    () => extractCategoryOptions(products),
    [products],
  )

  const handleVehicleChange = (nextVehicle: string) => {
    setVehicleFilter(nextVehicle)
    if (nextVehicle !== 'ALL' && engineFilter !== 'ALL') {
      const validEngines = extractEngineOptionsForVehicle(products, nextVehicle)
      if (!validEngines.includes(engineFilter)) {
        setEngineFilter('ALL')
      }
    }
  }

  const productOptions = useMemo<ProductComboboxOption[]>(() => {
    const stockByCode = new Map<string, number>()
    for (const row of stockRows) {
      stockByCode.set(row.sku, row.physicalTotal)
    }
    return products.map((product) => ({
      code: product.sku,
      oemCode: product.oemCode,
      name: product.name,
      brand: product.brand,
      compatibleVehicles: product.compatibleVehicles,
      physicalStock: stockByCode.get(product.sku) ?? product.stockAvailable,
      location: product.warehouseLocation,
      unitCostUsd: product.costUsd,
    }))
  }, [products, stockRows])

  const filteredProductOptions = useMemo<ProductComboboxOption[]>(() => {
    const stockByCode = new Map<string, number>()
    for (const row of stockRows) {
      stockByCode.set(row.sku, row.physicalTotal)
    }
    return products
      .filter(
        (product) =>
          matchesCategoryFilter(product, categoryFilter) &&
          matchesVehicleAndEngine(product, vehicleFilter, engineFilter),
      )
      .map((product) => ({
        code: product.sku,
        oemCode: product.oemCode,
        name: product.name,
        brand: product.brand,
        compatibleVehicles: product.compatibleVehicles,
        physicalStock: stockByCode.get(product.sku) ?? product.stockAvailable,
        location: product.warehouseLocation,
        unitCostUsd: product.costUsd,
      }))
  }, [products, stockRows, categoryFilter, vehicleFilter, engineFilter])

  const optionByCode = useMemo(() => {
    const map = new Map<string, ProductComboboxOption>()
    for (const opt of productOptions) {
      map.set(opt.code, opt)
    }
    return map
  }, [productOptions])

  // Tab 1: Nueva Orden de Compra
  const [selectedSupplierId, setSelectedSupplierId] = useState(
    () => suppliers[0]?.id ?? '',
  )
  const [paymentCondition, setPaymentCondition] = useState(
    PAYMENT_CONDITIONS[1],
  )
  const [orderNotes, setOrderNotes] = useState('')
  const [draftLines, setDraftLines] = useState<DraftOrderLine[]>(() => {
    const first = products[0]
    if (!first) {
      return []
    }
    return [
      {
        id: generateUuidV7(),
        code: first.sku,
        name: first.name,
        qty: '10',
        unitCostUsd: first.costUsd,
      },
    ]
  })
  const [linkedSuggestionIds, setLinkedSuggestionIds] = useState<string[]>([])

  // Tab 2: Reposición Sugerida IA (selección múltiple)
  const [selectedSuggestionIds, setSelectedSuggestionIds] = useState<string[]>(
    [],
  )

  // Tab 3: Órdenes de Compra (búsqueda, filtro, paginación y modal)
  const [poSearch, setPoSearch] = useState('')
  const [poStatusFilter, setPoStatusFilter] = useState<PoStatusFilter>('ALL')
  const [poPage, setPoPage] = useState(1)
  const [poPageSize, setPoPageSize] = useState<PageSizeOption>(10)
  const [detailOrder, setDetailOrder] = useState<PurchaseOrder | null>(null)

  // Tab 4: Proveedores (formulario completo, búsqueda y paginación)
  const [newSupplierName, setNewSupplierName] = useState('')
  const [newSupplierRif, setNewSupplierRif] = useState('')
  const [newSupplierPhone, setNewSupplierPhone] = useState('')
  const [newSupplierEmail, setNewSupplierEmail] = useState('')
  const [newSupplierCategory, setNewSupplierCategory] = useState(
    'Frenos y Filtros',
  )
  const [newSupplierLeadTime, setNewSupplierLeadTime] = useState('5')
  const [supplierSearch, setSupplierSearch] = useState('')
  const [supplierPage, setSupplierPage] = useState(1)
  const [supplierPageSize, setSupplierPageSize] = useState<PageSizeOption>(10)

  const selectedSupplier = useMemo(
    () =>
      suppliers.find((s) => s.id === selectedSupplierId) ??
      suppliers[0] ??
      null,
    [suppliers, selectedSupplierId],
  )

  const draftTotals = useMemo(() => {
    let totalUnits = 0
    let totalUsd = 0
    for (const line of draftLines) {
      const q = Math.max(0, Number(line.qty) || 0)
      const c = Math.max(0, Number(line.unitCostUsd) || 0)
      totalUnits += q
      totalUsd += q * c
    }
    return {
      itemsCount: draftLines.length,
      totalUnits,
      totalUsd: totalUsd.toFixed(2),
    }
  }, [draftLines])

  const handleAddDraftLine = () => {
    setFormError(null)
    setDraftLines((prev) => [
      ...prev,
      {
        id: generateUuidV7(),
        code: '',
        name: '',
        qty: '1',
        unitCostUsd: '0.00',
      },
    ])
  }

  const handleSelectDraftProduct = (lineId: string, code: string) => {
    const opt = optionByCode.get(code)
    setDraftLines((prev) =>
      prev.map((line) =>
        line.id === lineId
          ? {
              ...line,
              code,
              name: opt?.name ?? '',
              unitCostUsd: opt?.unitCostUsd ?? line.unitCostUsd,
            }
          : line,
      ),
    )
  }

  const handleUpdateDraftLine = (
    lineId: string,
    patch: Partial<Pick<DraftOrderLine, 'qty' | 'unitCostUsd'>>,
  ) => {
    setDraftLines((prev) =>
      prev.map((line) => (line.id === lineId ? { ...line, ...patch } : line)),
    )
  }

  const handleRemoveDraftLine = (lineId: string) => {
    setDraftLines((prev) => prev.filter((line) => line.id !== lineId))
  }

  const handleEmitNewOrder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedSupplier) {
      setFormError('Selecciona un proveedor antes de emitir la orden.')
      return
    }
    if (draftLines.length === 0) {
      setFormError('Agrega al menos un repuesto a la orden de compra.')
      return
    }
    const invalidLine = draftLines.some(
      (line) =>
        !line.code ||
        !Number.isFinite(Number(line.qty)) ||
        Number(line.qty) <= 0 ||
        !Number.isFinite(Number(line.unitCostUsd)) ||
        Number(line.unitCostUsd) <= 0,
    )
    if (invalidLine) {
      setFormError(
        'Todas las filas deben tener un repuesto seleccionado, cantidad > 0 y costo unitario > 0 USD.',
      )
      return
    }

    setFormError(null)
    const items: PurchaseOrderItem[] = draftLines.map((line) => ({
      code: line.code,
      name: line.name || optionByCode.get(line.code)?.name || line.code,
      qty: Number(line.qty),
      unitCostUsd: Number(line.unitCostUsd).toFixed(2),
    }))

    const created = createPurchaseOrder({
      supplierName: selectedSupplier.name,
      supplierRif: selectedSupplier.rif,
      paymentCondition,
      notes: orderNotes.trim(),
      items,
      suggestionIdsToMark: linkedSuggestionIds,
    })

    setNotice(
      `Orden de Compra ${created.poNumber} emitida a ${created.supplierName} por ${formatUsd(created.totalUsd)}.`,
    )
    setOrderNotes('')
    setLinkedSuggestionIds([])
    setDraftLines([])
    setDetailOrder(created)
  }

  const loadSuggestionsIntoNewOrder = (
    itemsToLoad: ReadonlyArray<PurchaseSuggestion>,
  ) => {
    if (itemsToLoad.length === 0) {
      return
    }
    const firstSupplierName = itemsToLoad[0].supplierName
    const matchedSupplier = suppliers.find(
      (s) =>
        s.name.toLowerCase().includes(firstSupplierName.toLowerCase()) ||
        firstSupplierName.toLowerCase().includes(s.name.toLowerCase()),
    )
    if (matchedSupplier) {
      setSelectedSupplierId(matchedSupplier.id)
    }

    setDraftLines(
      itemsToLoad.map((sug) => ({
        id: generateUuidV7(),
        code: sug.sku,
        name: sug.name,
        qty: String(sug.suggestedQty),
        unitCostUsd: sug.unitCostUsd,
      })),
    )
    setLinkedSuggestionIds(itemsToLoad.map((s) => s.id))
    setSelectedSuggestionIds([])
    setFormError(null)
    setActiveTab('NUEVA_ORDEN')
    setNotice(
      `Se cargaron ${itemsToLoad.length} repuesto(s) desde Reposición Sugerida IA en la planilla de Nueva Orden de Compra.`,
    )
  }

  const toggleSuggestionSelection = (id: string) => {
    setSelectedSuggestionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const pendingSuggestions = useMemo(
    () => suggestions.filter((s) => !s.converted),
    [suggestions],
  )

  const allPendingSelected =
    pendingSuggestions.length > 0 &&
    pendingSuggestions.every((s) => selectedSuggestionIds.includes(s.id))

  const toggleSelectAllSuggestions = () => {
    if (allPendingSelected) {
      setSelectedSuggestionIds([])
    } else {
      setSelectedSuggestionIds(pendingSuggestions.map((s) => s.id))
    }
  }

  // Filtrado y paginación de Órdenes de Compra
  const paginatedOrders = useMemo(() => {
    const query = poSearch.trim().toLowerCase()
    const filtered = orders.filter((po) => {
      if (poStatusFilter !== 'ALL' && po.status !== poStatusFilter) {
        return false
      }
      if (
        query &&
        !`${po.poNumber} ${po.supplierName}`.toLowerCase().includes(query)
      ) {
        return false
      }
      return true
    })
    const totalCount = filtered.length
    const totalPages = Math.max(1, Math.ceil(totalCount / poPageSize))
    const currentPage = Math.min(poPage, totalPages)
    const start = (currentPage - 1) * poPageSize
    return {
      rows: filtered.slice(start, start + poPageSize),
      totalCount,
      totalPages,
      currentPage,
      startIdx: totalCount === 0 ? 0 : start + 1,
      endIdx: Math.min(start + poPageSize, totalCount),
    }
  }, [orders, poSearch, poStatusFilter, poPage, poPageSize])

  // Filtrado y paginación de Proveedores
  const paginatedSuppliers = useMemo(() => {
    const query = supplierSearch.trim().toLowerCase()
    const filtered = suppliers.filter((sup) => {
      if (!query) {
        return true
      }
      return `${sup.name} ${sup.rif} ${sup.category ?? ''} ${sup.email ?? ''}`
        .toLowerCase()
        .includes(query)
    })
    const totalCount = filtered.length
    const totalPages = Math.max(1, Math.ceil(totalCount / supplierPageSize))
    const currentPage = Math.min(supplierPage, totalPages)
    const start = (currentPage - 1) * supplierPageSize
    return {
      rows: filtered.slice(start, start + supplierPageSize),
      totalCount,
      totalPages,
      currentPage,
      startIdx: totalCount === 0 ? 0 : start + 1,
      endIdx: Math.min(start + supplierPageSize, totalCount),
    }
  }, [suppliers, supplierSearch, supplierPage, supplierPageSize])

  const handleAddSupplier = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!newSupplierName.trim() || !newSupplierRif.trim()) {
      return
    }
    addSupplier({
      name: newSupplierName.trim(),
      rif: newSupplierRif.trim().toUpperCase(),
      leadTimeDays: Number(newSupplierLeadTime) || 5,
      phone: newSupplierPhone.trim() || '+58 412-000-0000',
      email: newSupplierEmail.trim() || 'contacto@proveedor.com.ve',
      category: newSupplierCategory.trim() || 'Repuestos Automotrices',
      rating: 'Nuevo',
    })
    setNotice(`Proveedor ${newSupplierName.trim()} registrado en el directorio.`)
    setNewSupplierName('')
    setNewSupplierRif('')
    setNewSupplierPhone('')
    setNewSupplierEmail('')
  }

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Compras, Proveedores y Reposición Sugerida IA
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Emisión de órdenes de compra multiproducto, reposición sugerida por
            rotación y directorio de proveedores.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Secciones de Compras"
          className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1"
        >
          {(
            [
              { id: 'NUEVA_ORDEN', label: 'Nueva Orden de Compra' },
              {
                id: 'REPOSICION_IA',
                label: `Reposición Sugerida IA (${pendingSuggestions.length})`,
              },
              { id: 'ORDENES', label: `Órdenes de Compra (${orders.length})` },
              { id: 'PROVEEDORES', label: `Proveedores (${suppliers.length})` },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id)
                  setFormError(null)
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#7A1622] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-[#0D9488]/30 bg-[#0D9488]/10 px-4 py-2.5 text-xs font-medium text-slate-800">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#0D9488]" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Cerrar aviso"
            className="rounded p-0.5 text-slate-500 hover:bg-white/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Pestaña 1: Nueva Orden de Compra */}
      {activeTab === 'NUEVA_ORDEN' && (
        <form
          onSubmit={handleEmitNewOrder}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FilePlus2 className="h-4 w-4 text-[#7A1622]" />
              <h2 className="text-sm font-bold text-slate-900">
                Constructor de Orden de Compra Multiproducto
              </h2>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
              {draftTotals.itemsCount} ítems · {draftTotals.totalUnits} uds
              solicitadas
            </span>
          </div>

          {formError && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
              {formError}
            </div>
          )}

          <div className="grid gap-3 text-xs md:grid-cols-3">
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Proveedor *</span>
              <select
                value={selectedSupplier?.id ?? ''}
                onChange={(e) => setSelectedSupplierId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              >
                {suppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name} · {sup.rif} ({sup.leadTimeDays}d)
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">
                Condición de Pago
              </span>
              <select
                value={paymentCondition}
                onChange={(e) => setPaymentCondition(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              >
                {PAYMENT_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">
                Observaciones / Instrucciones de entrega
              </span>
              <input
                type="text"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Ej. Entregar en muelle Almacén A antes de las 4:00 p. m."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              />
            </label>
          </div>

          {selectedSupplier && (
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-[#F8F9FA] px-4 py-2.5 text-[11px] text-slate-600">
              <span>
                <strong className="text-slate-800">RIF:</strong>{' '}
                <span className="font-mono">{selectedSupplier.rif}</span>
              </span>
              <span>
                <strong className="text-slate-800">Tiempo de entrega:</strong>{' '}
                {selectedSupplier.leadTimeDays} días
              </span>
              <span>
                <strong className="text-slate-800">Teléfono:</strong>{' '}
                {selectedSupplier.phone}
              </span>
              {selectedSupplier.category && (
                <span>
                  <strong className="text-slate-800">Categoría:</strong>{' '}
                  {selectedSupplier.category}
                </span>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Planilla de Repuestos Solicitados
            </h3>
            <button
              type="button"
              onClick={handleAddDraftLine}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B7D72]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Agregar repuesto a la orden</span>
            </button>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-[#F8F9FA] p-3">
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
              <SearchableFilterCombobox
                options={vehicleOptions}
                value={vehicleFilter}
                allLabel="Todos los vehículos"
                placeholder="Buscar vehículo..."
                ariaLabel="Filtrar por vehículo"
                onChange={handleVehicleChange}
              />
              <SearchableFilterCombobox
                options={engineOptions}
                value={engineFilter}
                allLabel="Todas las motorizaciones"
                placeholder="Buscar motor..."
                ariaLabel="Filtrar por motorización"
                onChange={setEngineFilter}
              />
              <SearchableFilterCombobox
                options={categoryOptions}
                value={categoryFilter}
                allLabel="Todas las categorías"
                placeholder="Buscar categoría..."
                ariaLabel="Filtrar por categoría"
                onChange={setCategoryFilter}
              />
            </div>

            <div className="flex justify-end">
              <span className="text-[11px] font-semibold text-slate-500">
                {filteredProductOptions.length} repuesto(s) disponibles en filtro
              </span>
            </div>
          </div>

          <div className="max-h-[460px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="min-w-[320px] px-3.5 py-2.5">Repuesto</th>
                  <th className="px-3.5 py-2.5 text-right">
                    Cantidad a pedir
                  </th>
                  <th className="px-3.5 py-2.5 text-right">
                    Costo Unitario (USD)
                  </th>
                  <th className="px-3.5 py-2.5 text-right">
                    Subtotal Fila (USD)
                  </th>
                  <th className="px-3.5 py-2.5 text-center">Quitar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {draftLines.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-xs text-slate-500"
                    >
                      La orden está vacía. Usa{' '}
                      <span className="font-semibold text-[#0D9488]">
                        + Agregar repuesto a la orden
                      </span>{' '}
                      o carga sugerencias desde{' '}
                      <span className="font-semibold text-slate-700">
                        Reposición Sugerida IA
                      </span>
                      .
                    </td>
                  </tr>
                ) : (
                  draftLines.map((line) => {
                    const rowSubtotal = (
                      Math.max(0, Number(line.qty) || 0) *
                      Math.max(0, Number(line.unitCostUsd) || 0)
                    ).toFixed(2)
                    return (
                      <tr key={line.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-2.5">
                          <ProductCombobox
                            compact
                            options={filteredProductOptions}
                            value={line.code}
                            onChange={(code) =>
                              handleSelectDraftProduct(line.id, code)
                            }
                            ariaLabel="Buscar repuesto para orden de compra"
                          />
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <input
                            type="number"
                            min="1"
                            aria-label={`Cantidad para ${line.code || 'repuesto'}`}
                            value={line.qty}
                            onChange={(e) =>
                              handleUpdateDraftLine(line.id, {
                                qty: e.target.value,
                              })
                            }
                            className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900"
                          />
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            aria-label={`Costo unitario USD para ${line.code || 'repuesto'}`}
                            value={line.unitCostUsd}
                            onChange={(e) =>
                              handleUpdateDraftLine(line.id, {
                                unitCostUsd: e.target.value,
                              })
                            }
                            className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-xs tabular-nums text-slate-900"
                          />
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                          {formatUsd(rowSubtotal)}
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftLine(line.id)}
                            aria-label="Eliminar fila de la orden"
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

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <div className="space-y-0.5 text-xs">
              <p className="text-slate-500">
                Resumen: <strong className="text-slate-800">{draftTotals.itemsCount}</strong> ítems ·{' '}
                <strong className="text-slate-800">{draftTotals.totalUnits}</strong> unidades totales
              </p>
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-base font-bold text-slate-900">
                  Total Orden: {formatUsd(draftTotals.totalUsd)}
                </span>
                <span className="font-mono text-xs font-semibold text-[#0D9488]">
                  Equivalente BCV:{' '}
                  {formatVes(
                    convertUsdToVes(draftTotals.totalUsd, bcvRate.rate),
                  )}
                </span>
              </div>
            </div>

            <button
              type="submit"
              className="rounded-lg bg-[#7A1622] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#61111B]"
            >
              Emitir Orden de Compra
            </button>
          </div>
        </form>
      )}

      {/* Pestaña 2: Reposición Sugerida IA */}
      {activeTab === 'REPOSICION_IA' && (
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#0D9488]" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Sugerencias de Reposición por Rotación y Stock Crítico
                </h2>
                <p className="text-xs text-slate-500">
                  Selecciona varios repuestos para agruparlos en una nueva orden
                  de compra.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={selectedSuggestionIds.length === 0}
              onClick={() =>
                loadSuggestionsIntoNewOrder(
                  suggestions.filter((s) =>
                    selectedSuggestionIds.includes(s.id),
                  ),
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#61111B] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>
                Cargar seleccionados en Nueva Orden ({selectedSuggestionIds.length})
              </span>
            </button>
          </div>

          <div className="max-h-[460px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2.5 text-center">
                    <input
                      type="checkbox"
                      aria-label="Seleccionar todas las sugerencias pendientes"
                      checked={allPendingSelected}
                      onChange={toggleSelectAllSuggestions}
                      className="h-3.5 w-3.5 rounded border-slate-300 accent-[#7A1622]"
                    />
                  </th>
                  <th className="px-3.5 py-2.5">Repuesto</th>
                  <th className="px-3.5 py-2.5 text-right">Stock / Reorden</th>
                  <th className="px-3.5 py-2.5 text-right">Cant. Sugerida</th>
                  <th className="px-3.5 py-2.5">Proveedor Sugerido</th>
                  <th className="px-3.5 py-2.5 text-right">Costo Est.</th>
                  <th className="px-3.5 py-2.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {suggestions.map((sug) => {
                  const checked = selectedSuggestionIds.includes(sug.id)
                  return (
                    <tr
                      key={sug.id}
                      className={`hover:bg-slate-50/70 ${
                        checked ? 'bg-[#7A1622]/[0.03]' : ''
                      }`}
                    >
                      <td className="px-3 py-3 text-center">
                        <input
                          type="checkbox"
                          disabled={sug.converted}
                          checked={checked}
                          onChange={() => toggleSuggestionSelection(sug.id)}
                          aria-label={`Seleccionar ${sug.sku}`}
                          className="h-3.5 w-3.5 rounded border-slate-300 accent-[#7A1622] disabled:opacity-40"
                        />
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-[#7A1622]">
                            {sug.sku}
                          </span>
                          <AiStatusBadge
                            status="AI_SUGGESTION"
                            confidence={sug.confidence}
                          />
                        </div>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {sug.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {sug.reason}
                        </p>
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums">
                        <span className="font-bold text-red-700">
                          {sug.currentStock}
                        </span>{' '}
                        <span className="text-slate-400">
                          / {sug.reorderPoint}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        <input
                          type="number"
                          min="1"
                          disabled={sug.converted}
                          aria-label={`Cantidad sugerida para ${sug.sku}`}
                          value={sug.suggestedQty}
                          onChange={(e) =>
                            updateSuggestionQty(
                              sug.id,
                              Math.max(1, Number(e.target.value) || 1),
                            )
                          }
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono font-semibold tabular-nums text-slate-900 disabled:bg-slate-100"
                        />
                      </td>
                      <td className="px-3.5 py-3">
                        <p className="font-medium text-slate-800">
                          {sug.supplierName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Entrega: {sug.leadTimeDays} días ·{' '}
                          {formatUsd(sug.unitCostUsd)} c/u
                        </p>
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                        {formatUsd(
                          (sug.suggestedQty * Number(sug.unitCostUsd)).toFixed(
                            2,
                          ),
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        {sug.converted ? (
                          <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Cargada en OC
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => loadSuggestionsIntoNewOrder([sug])}
                            className="rounded-lg border border-[#0D9488] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0D9488] transition-colors hover:bg-[#0D9488]/10"
                          >
                            Cargar en orden
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Pestaña 3: Órdenes de Compra */}
      {activeTab === 'ORDENES' && (
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              Historial de Órdenes de Compra
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative min-w-[230px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={poSearch}
                  onChange={(e) => {
                    setPoSearch(e.target.value)
                    setPoPage(1)
                  }}
                  placeholder="Buscar por N° de orden o proveedor..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900"
                />
              </div>

              <select
                aria-label="Filtrar órdenes por estado"
                value={poStatusFilter}
                onChange={(e) => {
                  setPoStatusFilter(e.target.value as PoStatusFilter)
                  setPoPage(1)
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
              >
                <option value="ALL">Todos los estados</option>
                <option value="EMITIDA">Emitida</option>
                <option value="PARCIAL">Parcial</option>
                <option value="RECIBIDA">Recibida</option>
                <option value="CANCELADA">Cancelada</option>
                <option value="BORRADOR">Borrador</option>
              </select>
            </div>
          </div>

          <div className="max-h-[460px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3.5 py-2.5">N° Orden</th>
                  <th className="px-3.5 py-2.5">Proveedor</th>
                  <th className="px-3.5 py-2.5">Fecha</th>
                  <th className="px-3.5 py-2.5">Estado</th>
                  <th className="px-3.5 py-2.5 text-right">Ítems</th>
                  <th className="px-3.5 py-2.5 text-right">Total (USD / Bs.)</th>
                  <th className="px-3.5 py-2.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedOrders.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-8 text-center text-xs text-slate-500"
                    >
                      No se encontraron órdenes de compra con el filtro actual.
                    </td>
                  </tr>
                ) : (
                  paginatedOrders.rows.map((po) => {
                    const badge = STATUS_BADGE_MAP[po.status]
                    return (
                      <tr key={po.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-2.5 font-mono font-bold text-[#7A1622]">
                          {po.poNumber}
                        </td>
                        <td className="px-3.5 py-2.5 font-medium text-slate-800">
                          {po.supplierName}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-500">
                          {po.createdAt}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-700">
                          {po.itemsCount}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <p className="font-mono font-bold tabular-nums text-slate-900">
                            {formatUsd(po.totalUsd)}
                          </p>
                          <p className="font-mono text-[10px] text-slate-500">
                            {formatVes(
                              convertUsdToVes(po.totalUsd, bcvRate.rate),
                            )}
                          </p>
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {po.status === 'BORRADOR' && (
                              <button
                                type="button"
                                onClick={() => {
                                  emitPurchaseOrder(po.id)
                                  setNotice(
                                    `Orden ${po.poNumber} emitida correctamente.`,
                                  )
                                }}
                                className="rounded-lg bg-[#7A1622] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#61111B]"
                              >
                                Emitir
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDetailOrder(po)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#0D9488] hover:text-[#0D9488]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Ver / Descargar</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Mostrando{' '}
              <strong className="text-slate-900">
                {paginatedOrders.startIdx}–{paginatedOrders.endIdx}
              </strong>{' '}
              de{' '}
              <strong className="text-slate-900">
                {paginatedOrders.totalCount}
              </strong>
            </span>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-medium text-slate-500">
                  Mostrar:
                </span>
                {([10, 20, 50] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      setPoPageSize(size)
                      setPoPage(1)
                    }}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      poPageSize === size
                        ? 'bg-[#7A1622] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={paginatedOrders.currentPage <= 1}
                  onClick={() => setPoPage(paginatedOrders.currentPage - 1)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Anterior
                </button>
                <span className="font-mono text-[11px] text-slate-500">
                  {paginatedOrders.currentPage}/{paginatedOrders.totalPages}
                </span>
                <button
                  type="button"
                  disabled={
                    paginatedOrders.currentPage >= paginatedOrders.totalPages
                  }
                  onClick={() => setPoPage(paginatedOrders.currentPage + 1)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Siguiente
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Pestaña 4: Proveedores */}
      {activeTab === 'PROVEEDORES' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleAddSupplier}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4"
          >
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#7A1622]" />
              <h2 className="text-sm font-bold text-slate-900">
                Registrar Proveedor
              </h2>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                Razón Social *
              </span>
              <input
                type="text"
                required
                value={newSupplierName}
                onChange={(e) => setNewSupplierName(e.target.value)}
                placeholder="Ej. Distribuidora Central C.A."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              />
            </label>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">RIF *</span>
                <input
                  type="text"
                  required
                  value={newSupplierRif}
                  onChange={(e) => setNewSupplierRif(e.target.value)}
                  placeholder="J-30112233-4"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Teléfono / WhatsApp
                </span>
                <input
                  type="text"
                  value={newSupplierPhone}
                  onChange={(e) => setNewSupplierPhone(e.target.value)}
                  placeholder="+58 412-555-0199"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                Correo electrónico
              </span>
              <input
                type="email"
                value={newSupplierEmail}
                onChange={(e) => setNewSupplierEmail(e.target.value)}
                placeholder="ventas@proveedor.com.ve"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              />
            </label>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Categoría principal
                </span>
                <input
                  type="text"
                  value={newSupplierCategory}
                  onChange={(e) => setNewSupplierCategory(e.target.value)}
                  placeholder="Ej. Frenos y Filtros"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Tiempo de entrega (días)
                </span>
                <input
                  type="number"
                  min="1"
                  value={newSupplierLeadTime}
                  onChange={(e) => setNewSupplierLeadTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#61111B]"
            >
              Guardar Proveedor
            </button>
          </form>

          <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Directorio de Proveedores ({paginatedSuppliers.totalCount})
              </h2>

              <div className="relative min-w-[230px] text-xs">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={supplierSearch}
                  onChange={(e) => {
                    setSupplierSearch(e.target.value)
                    setSupplierPage(1)
                  }}
                  placeholder="Buscar por nombre, RIF o categoría..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="max-h-[460px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3.5 py-2.5">Razón Social y RIF</th>
                    <th className="px-3.5 py-2.5">Categoría</th>
                    <th className="px-3.5 py-2.5">Contacto</th>
                    <th className="px-3.5 py-2.5 text-right">
                      Tiempo de entrega
                    </th>
                    <th className="px-3.5 py-2.5 text-right">Desempeño</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {paginatedSuppliers.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        No hay proveedores que coincidan con tu búsqueda.
                      </td>
                    </tr>
                  ) : (
                    paginatedSuppliers.rows.map((sup) => (
                      <tr key={sup.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-2.5">
                          <p className="font-semibold text-slate-900">
                            {sup.name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {sup.rif}
                          </p>
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700">
                          {sup.category ?? 'General'}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <p className="text-slate-700">{sup.phone}</p>
                          {sup.email && (
                            <p className="text-[11px] text-slate-500">
                              {sup.email}
                            </p>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-slate-800">
                          {sup.leadTimeDays} días
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <span className="inline-flex rounded-full bg-[#0D9488]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0D9488]">
                            {sup.rating}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span>
                Mostrando{' '}
                <strong className="text-slate-900">
                  {paginatedSuppliers.startIdx}–{paginatedSuppliers.endIdx}
                </strong>{' '}
                de{' '}
                <strong className="text-slate-900">
                  {paginatedSuppliers.totalCount}
                </strong>
              </span>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-medium text-slate-500">
                    Mostrar:
                  </span>
                  {([10, 20, 50] as const).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => {
                        setSupplierPageSize(size)
                        setSupplierPage(1)
                      }}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        supplierPageSize === size
                          ? 'bg-[#7A1622] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={paginatedSuppliers.currentPage <= 1}
                    onClick={() =>
                      setSupplierPage(paginatedSuppliers.currentPage - 1)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Anterior
                  </button>
                  <span className="font-mono text-[11px] text-slate-500">
                    {paginatedSuppliers.currentPage}/
                    {paginatedSuppliers.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={
                      paginatedSuppliers.currentPage >=
                      paginatedSuppliers.totalPages
                    }
                    onClick={() =>
                      setSupplierPage(paginatedSuppliers.currentPage + 1)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Modal de Detalle y Descarga de Orden de Compra */}
      {detailOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="po-detail-title"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3
                  id="po-detail-title"
                  className="font-mono text-base font-bold text-[#7A1622]"
                >
                  {detailOrder.poNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  Detalle oficial de Orden de Compra · {detailOrder.createdAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                aria-label="Cerrar detalle de orden"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto p-6 text-xs">
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-[#F8F9FA] p-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Proveedor
                  </p>
                  <p className="font-bold text-slate-900">
                    {detailOrder.supplierName}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    RIF
                  </p>
                  <p className="font-mono font-semibold text-slate-800">
                    {detailOrder.supplierRif ?? 'Por confirmar'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Condición de Pago
                  </p>
                  <p className="font-medium text-slate-800">
                    {detailOrder.paymentCondition ?? 'Contado / Prepago'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Estado
                  </p>
                  <span
                    className={`mt-0.5 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_MAP[detailOrder.status].className}`}
                  >
                    {STATUS_BADGE_MAP[detailOrder.status].label}
                  </span>
                </div>
              </div>

              {detailOrder.notes && (
                <p className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-600">
                  <strong className="text-slate-800">Observaciones:</strong>{' '}
                  {detailOrder.notes}
                </p>
              )}

              <div className="max-h-64 overflow-x-auto overflow-y-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Código</th>
                      <th className="px-3 py-2">Repuesto</th>
                      <th className="px-3 py-2 text-right">Cant.</th>
                      <th className="px-3 py-2 text-right">Costo Unit.</th>
                      <th className="px-3 py-2 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {detailOrder.items && detailOrder.items.length > 0 ? (
                      detailOrder.items.map((item) => (
                        <tr key={item.code}>
                          <td className="px-3 py-2 font-mono font-bold text-[#7A1622]">
                            {item.code}
                          </td>
                          <td className="px-3 py-2 text-slate-800">
                            {item.name}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {item.qty}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {formatUsd(item.unitCostUsd)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-slate-900">
                            {formatUsd(
                              (item.qty * Number(item.unitCostUsd)).toFixed(2),
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-3 py-4 text-center text-slate-500"
                        >
                          Orden consolidada ({detailOrder.itemsCount} ítems).
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Total Orden: {formatUsd(detailOrder.totalUsd)}
                  </p>
                  <p className="font-mono text-[11px] font-semibold text-[#0D9488]">
                    Equivalente BCV:{' '}
                    {formatVes(
                      convertUsdToVes(detailOrder.totalUsd, bcvRate.rate),
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Imprimir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadPurchaseOrderHtml(detailOrder, bcvRate.rate)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B7D72]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Descargar Orden</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
