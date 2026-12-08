import {
  ArrowLeftRight,
  CheckCircle2,
  ClipboardList,
  History,
  PackagePlus,
  Plus,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { HomologatedErrorAlert } from '../../common/components/homologated-error-alert'
import type { AppError } from '../../common/types/operational'
import { generateUuidV7 } from '../../common/utils/uuid'
import { useBackofficeAuth } from '../components/backoffice-auth-store'
import { useBackofficeData } from '../components/backoffice-data-store'
import {
  ProductCombobox,
  type ProductComboboxOption,
} from '../components/product-combobox'
import {
  INITIAL_ADJUSTMENT_HISTORY,
  INITIAL_RECEPTION_HISTORY,
  INITIAL_TRANSFER_HISTORY,
  type AdjustmentHistoryRecord,
  type ReceptionHistoryRecord,
  type TransferHistoryRecord,
} from '../data/mock-inventory-system'
import type { InventoryStockRow } from '../types/inventory-system'
import type { CatalogProduct, ProductGama } from '../types/operations'

type MovementTab = 'RECEPCION' | 'TRANSFERENCIA' | 'AJUSTE'
type DatePreset = 'ALL' | 'TODAY' | '7D' | '30D'
type PageSizeOption = 10 | 20 | 50

interface HistoryFilterState {
  search: string
  datePreset: DatePreset
  exactDate: string
  page: number
  pageSize: PageSizeOption
}

interface ReceptionLineItem {
  id: string
  code: string
  location: string
  orderedQty: number
  receivedQty: string
}

const WAREHOUSE_LOCATIONS: ReadonlyArray<string> = [
  'Almacén A · Pasillo 01 · Estante A · Nivel 1',
  'Almacén A · Pasillo 02 · Estante B · Nivel 2',
  'Almacén A · Pasillo 03 · Estante A · Nivel 3',
  'Almacén B · Pasillo 04 · Estante C · Nivel 1',
  'Almacén B · Pasillo 05 · Estante D · Nivel 2',
]

const ZONE_LOCATIONS: ReadonlyArray<string> = [
  'Almacén A · Pasillo 01',
  'Almacén A · Pasillo 02',
  'Almacén B · Pasillo 04',
  'Mostrador / Tienda',
]

const ADJUSTMENT_REASONS: ReadonlyArray<string> = [
  'Daño interno',
  'Merma',
  'Devolución',
  'Hallazgo en almacén',
]

const INITIAL_FILTER_STATE: HistoryFilterState = {
  search: '',
  datePreset: 'ALL',
  exactDate: '',
  page: 1,
  pageSize: 10,
}

function formatRowLocation(
  warehouse: string,
  aisle: string,
  shelf: string,
  level: string,
): string {
  return `${warehouse} · ${aisle} · ${shelf} · ${level}`
}

function getTodayIsoString(): string {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function createTimestampInfo(): { isoDate: string; displayDate: string } {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  const time = now.toLocaleTimeString('es-VE', {
    hour: '2-digit',
    minute: '2-digit',
  })
  return {
    isoDate: `${yyyy}-${mm}-${dd}`,
    displayDate: `${dd}/${mm}/${yyyy} ${time}`,
  }
}

function diffDaysIso(targetIso: string, todayIso: string): number {
  const [ty, tm, td] = todayIso.split('-').map(Number)
  const [y, m, d] = targetIso.split('-').map(Number)
  const todayUtc = Date.UTC(ty, tm - 1, td)
  const targetUtc = Date.UTC(y, m - 1, d)
  return Math.round((todayUtc - targetUtc) / (1000 * 60 * 60 * 24))
}

function filterAndPaginateHistory<T extends { isoDate: string }>(
  items: ReadonlyArray<T>,
  filter: HistoryFilterState,
  todayIso: string,
  getSearchableText: (item: T) => string,
): {
  rows: T[]
  totalCount: number
  totalPages: number
  currentPage: number
  startIdx: number
  endIdx: number
} {
  const normalizedQuery = filter.search.trim().toLowerCase()
  const filtered = items.filter((item) => {
    if (
      normalizedQuery &&
      !getSearchableText(item).toLowerCase().includes(normalizedQuery)
    ) {
      return false
    }
    if (filter.exactDate && item.isoDate !== filter.exactDate) {
      return false
    }
    if (filter.datePreset !== 'ALL') {
      const days = diffDaysIso(item.isoDate, todayIso)
      if (filter.datePreset === 'TODAY' && days !== 0) {
        return false
      }
      if (filter.datePreset === '7D' && (days < 0 || days > 7)) {
        return false
      }
      if (filter.datePreset === '30D' && (days < 0 || days > 30)) {
        return false
      }
    }
    return true
  })

  const totalCount = filtered.length
  const totalPages = Math.max(1, Math.ceil(totalCount / filter.pageSize))
  const currentPage = Math.min(filter.page, totalPages)
  const start = (currentPage - 1) * filter.pageSize
  const rows = filtered.slice(start, start + filter.pageSize)
  return {
    rows,
    totalCount,
    totalPages,
    currentPage,
    startIdx: totalCount === 0 ? 0 : start + 1,
    endIdx: Math.min(start + filter.pageSize, totalCount),
  }
}

interface HistoryToolbarProps {
  filter: HistoryFilterState
  onChange: (patch: Partial<HistoryFilterState>) => void
}

function HistoryToolbar({ filter, onChange }: HistoryToolbarProps) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-[#F8F9FA] p-2.5 text-xs">
      <div className="relative min-w-[220px] flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={filter.search}
          onChange={(e) => onChange({ search: e.target.value, page: 1 })}
          placeholder="Buscar por código, repuesto o documento..."
          className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#7A1622] focus:outline-none"
        />
      </div>

      <select
        aria-label="Filtrar por período"
        value={filter.datePreset}
        onChange={(e) =>
          onChange({
            datePreset: e.target.value as DatePreset,
            page: 1,
          })
        }
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
      >
        <option value="ALL">Todos los períodos</option>
        <option value="TODAY">Hoy</option>
        <option value="7D">Últimos 7 días</option>
        <option value="30D">Últimos 30 días</option>
      </select>

      <input
        type="date"
        aria-label="Filtrar por fecha exacta"
        value={filter.exactDate}
        onChange={(e) => onChange({ exactDate: e.target.value, page: 1 })}
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
      />

      {(filter.search || filter.datePreset !== 'ALL' || filter.exactDate) && (
        <button
          type="button"
          onClick={() =>
            onChange({
              search: '',
              datePreset: 'ALL',
              exactDate: '',
              page: 1,
            })
          }
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
        >
          Limpiar
        </button>
      )}
    </div>
  )
}

interface HistoryPaginationFooterProps {
  startIdx: number
  endIdx: number
  totalCount: number
  currentPage: number
  totalPages: number
  pageSize: PageSizeOption
  onPageChange: (page: number) => void
  onPageSizeChange: (size: PageSizeOption) => void
}

function HistoryPaginationFooter({
  startIdx,
  endIdx,
  totalCount,
  currentPage,
  totalPages,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: HistoryPaginationFooterProps) {
  return (
    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
      <span>
        Mostrando <strong className="text-slate-900">{startIdx}–{endIdx}</strong>{' '}
        de <strong className="text-slate-900">{totalCount}</strong>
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
              onClick={() => onPageSizeChange(size)}
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                pageSize === size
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
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Anterior
          </button>
          <span className="font-mono text-[11px] text-slate-500">
            {currentPage}/{totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Siguiente
          </button>
        </div>
      </div>
    </div>
  )
}

function buildInitialPoItems(
  poNumber: string,
  stockRows: ReadonlyArray<InventoryStockRow>,
): ReceptionLineItem[] {
  if (stockRows.length === 0) {
    return []
  }
  const offset = poNumber.endsWith('0095') ? 2 : 0
  const slice: InventoryStockRow[] = []
  for (let idx = 0; idx < Math.min(3, stockRows.length); idx += 1) {
    const item = stockRows[(offset + idx) % stockRows.length]
    if (item && !slice.some((s) => s.sku === item.sku)) {
      slice.push(item)
    }
  }
  return slice.map((row, idx) => {
    const ordered = idx === 0 ? 12 : idx === 1 ? 8 : 6
    return {
      id: generateUuidV7(),
      code: row.sku,
      location: formatRowLocation(
        row.warehouse,
        row.aisle,
        row.shelf,
        row.level,
      ),
      orderedQty: ordered,
      receivedQty: String(ordered),
    }
  })
}

/**
 * Pantalla BO-09: Recepción de Mercancía, Ajustes y Transferencias (/admin/inventario/movimientos).
 */
export function InventoryMovementsPage() {
  const { user } = useBackofficeAuth()
  const {
    products,
    stockRows,
    purchaseOrders,
    upsertProduct,
    receivePurchaseOrder,
    transferStock,
    adjustStock,
  } = useBackofficeData()

  const [todayIso] = useState(() => getTodayIsoString())
  const [activeTab, setActiveTab] = useState<MovementTab>('RECEPCION')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<AppError | null>(null)

  const responsibleLabel = user?.email ?? 'almacen@karsys.com'

  const productOptions = useMemo<ProductComboboxOption[]>(() => {
    const productByCode = new Map<string, CatalogProduct>()
    for (const product of products) {
      productByCode.set(product.sku, product)
    }

    const seen = new Set<string>()
    const list: ProductComboboxOption[] = []

    for (const row of stockRows) {
      seen.add(row.sku)
      const catalogItem = productByCode.get(row.sku)
      list.push({
        code: row.sku,
        oemCode: catalogItem?.oemCode,
        name: catalogItem?.name ?? row.name,
        brand: catalogItem?.brand ?? 'Karsys',
        compatibleVehicles: catalogItem?.compatibleVehicles,
        physicalStock: row.physicalTotal,
        location: formatRowLocation(
          row.warehouse,
          row.aisle,
          row.shelf,
          row.level,
        ),
        unitCostUsd: catalogItem?.costUsd ?? '0.00',
      })
    }

    for (const product of products) {
      if (seen.has(product.sku)) {
        continue
      }
      list.push({
        code: product.sku,
        oemCode: product.oemCode,
        name: product.name,
        brand: product.brand,
        compatibleVehicles: product.compatibleVehicles,
        physicalStock: product.stockAvailable,
        location: product.warehouseLocation || WAREHOUSE_LOCATIONS[0],
        unitCostUsd: product.costUsd,
      })
    }

    return list
  }, [products, stockRows])

  const optionByCode = useMemo(() => {
    const map = new Map<string, ProductComboboxOption>()
    for (const opt of productOptions) {
      map.set(opt.code, opt)
    }
    return map
  }, [productOptions])

  const receivableOrders = useMemo(() => {
    const emitted = purchaseOrders.filter((po) => po.status === 'EMITIDA')
    if (emitted.length > 0) {
      return emitted
    }
    return [
      {
        id: 'po-default-1',
        poNumber: 'OC-2026-0092',
        supplierName: 'Importadora Autopartes Centro',
      },
      {
        id: 'po-default-2',
        poNumber: 'OC-2026-0095',
        supplierName: 'Distribuidora Frenos del Centro',
      },
    ]
  }, [purchaseOrders])

  // Tab 1: Recepción de Compras
  const [poNumber, setPoNumber] = useState(
    () => receivableOrders[0]?.poNumber ?? 'OC-2026-0092',
  )
  const [supplierInvoice, setSupplierInvoice] = useState('')
  const [receptionItems, setReceptionItems] = useState<ReceptionLineItem[]>(
    () =>
      buildInitialPoItems(
        receivableOrders[0]?.poNumber ?? 'OC-2026-0092',
        stockRows,
      ),
  )
  const [receptionHistory, setReceptionHistory] = useState<
    ReceptionHistoryRecord[]
  >(() => [...INITIAL_RECEPTION_HISTORY])
  const [receptionFilter, setReceptionFilter] = useState<HistoryFilterState>(
    INITIAL_FILTER_STATE,
  )

  // Modal: Alta Rápida en Catálogo
  const [quickCreateOpen, setQuickCreateOpen] = useState(false)
  const [quickTargetRowId, setQuickTargetRowId] = useState<string | null>(null)
  const [quickCode, setQuickCode] = useState('')
  const [quickOemCode, setQuickOemCode] = useState('')
  const [quickName, setQuickName] = useState('')
  const [quickBrand, setQuickBrand] = useState('')
  const [quickGama, setQuickGama] = useState<ProductGama>('OEM')
  const [quickCostUsd, setQuickCostUsd] = useState('')
  const [quickLocation, setQuickLocation] = useState(WAREHOUSE_LOCATIONS[0])
  const [quickError, setQuickError] = useState<string | null>(null)

  // Tab 2: Transferencias entre Almacenes
  const [transferCode, setTransferCode] = useState(
    () => stockRows[0]?.sku ?? '',
  )
  const [originLoc, setOriginLoc] = useState(ZONE_LOCATIONS[0])
  const [destLoc, setDestLoc] = useState(ZONE_LOCATIONS[2])
  const [transferQty, setTransferQty] = useState('4')
  const [transferHistory, setTransferHistory] = useState<
    TransferHistoryRecord[]
  >(() => [...INITIAL_TRANSFER_HISTORY])
  const [transferFilter, setTransferFilter] = useState<HistoryFilterState>(
    INITIAL_FILTER_STATE,
  )

  // Tab 3: Ajustes de Inventario
  const [adjustCode, setAdjustCode] = useState(() => stockRows[0]?.sku ?? '')
  const [adjustDirection, setAdjustDirection] = useState<'ENTRADA' | 'SALIDA'>(
    'SALIDA',
  )
  const [adjustQty, setAdjustQty] = useState('1')
  const [adjustReason, setAdjustReason] = useState(ADJUSTMENT_REASONS[0])
  const [adjustNotes, setAdjustNotes] = useState('')
  const [adjustmentHistory, setAdjustmentHistory] = useState<
    AdjustmentHistoryRecord[]
  >(() => [...INITIAL_ADJUSTMENT_HISTORY])
  const [adjustmentFilter, setAdjustmentFilter] = useState<HistoryFilterState>(
    INITIAL_FILTER_STATE,
  )

  const paginatedReceptions = useMemo(
    () =>
      filterAndPaginateHistory(
        receptionHistory,
        receptionFilter,
        todayIso,
        (rec) =>
          `${rec.poNumber} ${rec.supplierInvoice} ${rec.responsible} ${rec.displayDate}`,
      ),
    [receptionHistory, receptionFilter, todayIso],
  )

  const paginatedTransfers = useMemo(
    () =>
      filterAndPaginateHistory(
        transferHistory,
        transferFilter,
        todayIso,
        (trf) =>
          `${trf.transferCode} ${trf.partLabel} ${trf.route} ${trf.responsible}`,
      ),
    [transferHistory, transferFilter, todayIso],
  )

  const paginatedAdjustments = useMemo(
    () =>
      filterAndPaginateHistory(
        adjustmentHistory,
        adjustmentFilter,
        todayIso,
        (adj) =>
          `${adj.partLabel} ${adj.reason} ${adj.notes} ${adj.responsible}`,
      ),
    [adjustmentHistory, adjustmentFilter, todayIso],
  )

  const handlePoChange = (nextPo: string) => {
    setPoNumber(nextPo)
    setError(null)
    setReceptionItems(buildInitialPoItems(nextPo, stockRows))
  }

  const handleAddEmptyReceptionRow = () => {
    setError(null)
    setReceptionItems((prev) => [
      ...prev,
      {
        id: generateUuidV7(),
        code: '',
        location: WAREHOUSE_LOCATIONS[0],
        orderedQty: 0,
        receivedQty: '1',
      },
    ])
  }

  const handleSelectRowProduct = (rowId: string, code: string) => {
    const opt = optionByCode.get(code)
    setReceptionItems((prev) =>
      prev.map((item) =>
        item.id === rowId
          ? {
              ...item,
              code,
              location: opt?.location ?? item.location,
            }
          : item,
      ),
    )
  }

  const handleUpdateReceptionItem = (
    id: string,
    patch: Partial<Pick<ReceptionLineItem, 'receivedQty' | 'location'>>,
  ) => {
    setReceptionItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  const handleRemoveReceptionItem = (id: string) => {
    setReceptionItems((prev) => prev.filter((item) => item.id !== id))
  }

  const openQuickCreateModal = (
    prefillText = '',
    targetRowId: string | null = null,
  ) => {
    const trimmed = prefillText.trim()
    const looksLikeCode =
      trimmed.length > 0 && !trimmed.includes(' ') && /[0-9-]/.test(trimmed)

    setQuickTargetRowId(targetRowId)
    setQuickCode(looksLikeCode ? trimmed.toUpperCase() : '')
    setQuickOemCode('')
    setQuickName(looksLikeCode ? '' : trimmed)
    setQuickBrand('')
    setQuickGama('OEM')
    setQuickCostUsd('')
    setQuickLocation(WAREHOUSE_LOCATIONS[0])
    setQuickError(null)
    setQuickCreateOpen(true)
  }

  const handleQuickCreateSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const normalizedCode = quickCode.trim().toUpperCase()
    const trimmedName = quickName.trim()
    const parsedCost = Number(quickCostUsd)

    if (
      !normalizedCode ||
      !trimmedName ||
      !Number.isFinite(parsedCost) ||
      parsedCost <= 0
    ) {
      setQuickError(
        'Completa el código del repuesto, la descripción y un costo unitario mayor a 0 USD.',
      )
      return
    }

    const alreadyExists =
      products.some((p) => p.sku.toUpperCase() === normalizedCode) ||
      stockRows.some((s) => s.sku.toUpperCase() === normalizedCode)

    if (alreadyExists) {
      setQuickError(
        `El código ${normalizedCode} ya existe en el catálogo. Búscalo directamente en el selector.`,
      )
      return
    }

    const defaultMargin = 35
    const calculatedPriceUsd = (parsedCost * (1 + defaultMargin / 100)).toFixed(
      2,
    )

    const newProduct: CatalogProduct = {
      id: generateUuidV7(),
      sku: normalizedCode,
      name: trimmedName,
      brand: quickBrand.trim() || 'Genérico',
      gama: quickGama,
      oemCode: quickOemCode.trim() || 'N/A',
      costUsd: parsedCost.toFixed(2),
      marginPercent: defaultMargin,
      priceUsd: calculatedPriceUsd,
      isActive: true,
      isKit: false,
      kitComponents: [],
      hasDeterminantVariable: false,
      equivalences: [],
      warehouseLocation: quickLocation,
      stockAvailable: 0,
      compatibleVehicles: 'Por asignar en catálogo',
    }

    upsertProduct(newProduct, false)

    if (activeTab === 'RECEPCION') {
      setReceptionItems((prev) => {
        if (quickTargetRowId && prev.some((r) => r.id === quickTargetRowId)) {
          return prev.map((row) =>
            row.id === quickTargetRowId
              ? { ...row, code: newProduct.sku, location: quickLocation }
              : row,
          )
        }
        return [
          ...prev,
          {
            id: generateUuidV7(),
            code: newProduct.sku,
            location: quickLocation,
            orderedQty: 0,
            receivedQty: '1',
          },
        ]
      })
    } else if (activeTab === 'TRANSFERENCIA') {
      setTransferCode(newProduct.sku)
    } else {
      setAdjustCode(newProduct.sku)
    }

    setQuickCreateOpen(false)
    setQuickTargetRowId(null)
    setNotice(
      `Repuesto ${newProduct.sku} creado en el catálogo${
        activeTab === 'RECEPCION'
          ? ' y agregado a la planilla de recepción activa'
          : ''
      }.`,
    )
  }

  const totalReceptionUnits = useMemo(
    () =>
      receptionItems.reduce(
        (acc, item) => acc + Math.max(0, Number(item.receivedQty) || 0),
        0,
      ),
    [receptionItems],
  )

  const handleReceptionSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supplierInvoice.trim()) {
      setError({
        code: 'VAL-001',
        title: 'Factura/Guía requerida',
        message: 'Ingresa el número de factura o guía del proveedor.',
        severity: 'warning',
      })
      return
    }
    if (receptionItems.length === 0) {
      setError({
        code: 'VAL-002',
        title: 'Planilla sin repuestos',
        message:
          'Agrega al menos un repuesto a la planilla antes de confirmar la recepción.',
        severity: 'warning',
      })
      return
    }
    const missingCode = receptionItems.some((item) => !item.code)
    if (missingCode) {
      setError({
        code: 'VAL-003',
        title: 'Repuesto sin seleccionar',
        message:
          'Selecciona un repuesto en todas las filas de la planilla o elimina las filas vacías.',
        severity: 'warning',
      })
      return
    }
    const invalidQty = receptionItems.some(
      (item) =>
        !Number.isFinite(Number(item.receivedQty)) ||
        Number(item.receivedQty) <= 0,
    )
    if (invalidQty) {
      setError({
        code: 'VAL-004',
        title: 'Cantidad inválida',
        message:
          'Todas las filas deben tener una cantidad recibida mayor a 0.',
        severity: 'warning',
      })
      return
    }

    setError(null)
    const invoiceTrimmed = supplierInvoice.trim()
    const { isoDate, displayDate } = createTimestampInfo()

    for (const item of receptionItems) {
      receivePurchaseOrder({
        poNumber,
        supplierInvoice: invoiceTrimmed,
        sku: item.code,
        qty: Number(item.receivedQty),
        location: item.location,
      })
    }

    setReceptionHistory((prev) => [
      {
        id: generateUuidV7(),
        isoDate,
        displayDate,
        poNumber,
        supplierInvoice: invoiceTrimmed,
        itemsCount: receptionItems.length,
        totalUnits: totalReceptionUnits,
        responsible: responsibleLabel,
      },
      ...prev,
    ])
    setReceptionFilter((prev) => ({ ...prev, page: 1 }))

    setNotice(
      `Recepción confirmada para ${poNumber} (${receptionItems.length} ítems · +${totalReceptionUnits} uds ingresadas al inventario).`,
    )
    setSupplierInvoice('')
  }

  const selectedTransferOption = optionByCode.get(transferCode) ?? null
  const selectedAdjustOption = optionByCode.get(adjustCode) ?? null

  const handleTransferSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!transferCode || !selectedTransferOption) {
      setError({
        code: 'VAL-001',
        title: 'Repuesto requerido',
        message: 'Busca y selecciona el repuesto que deseas trasladar.',
        severity: 'warning',
      })
      return
    }
    if (originLoc === destLoc) {
      setError({
        code: 'INV-005',
        title: 'Ubicaciones idénticas',
        message: 'La ubicación de origen y destino deben ser distintas.',
        severity: 'warning',
      })
      return
    }
    const qty = Number(transferQty)
    if (!Number.isFinite(qty) || qty <= 0) {
      setError({
        code: 'VAL-002',
        title: 'Cantidad inválida',
        message: 'Ingresa una cantidad a trasladar mayor a 0.',
        severity: 'warning',
      })
      return
    }

    setError(null)
    transferStock(transferCode, originLoc, destLoc, qty)

    const { isoDate, displayDate } = createTimestampInfo()
    const nextCodeNum = 155 + transferHistory.length
    const trfCode = `TRF-2026-0${nextCodeNum}`

    setTransferHistory((prev) => [
      {
        id: generateUuidV7(),
        isoDate,
        transferCode: trfCode,
        displayDate,
        partCode: selectedTransferOption.code,
        partLabel: `${selectedTransferOption.code} — ${selectedTransferOption.name}`,
        qty,
        route: `${originLoc} → ${destLoc}`,
        responsible: responsibleLabel,
      },
      ...prev,
    ])
    setTransferFilter((prev) => ({ ...prev, page: 1 }))

    setNotice(
      `Transferencia ${trfCode} confirmada: ${qty} uds de ${transferCode} (${originLoc} → ${destLoc}).`,
    )
  }

  const handleAdjustmentSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!adjustCode || !selectedAdjustOption) {
      setError({
        code: 'VAL-001',
        title: 'Repuesto requerido',
        message: 'Busca y selecciona el repuesto antes de registrar el ajuste.',
        severity: 'warning',
      })
      return
    }
    const qty = Number(adjustQty)
    if (!Number.isFinite(qty) || qty <= 0) {
      setError({
        code: 'VAL-002',
        title: 'Cantidad inválida',
        message: 'La cantidad del ajuste debe ser mayor a 0.',
        severity: 'warning',
      })
      return
    }
    if (!adjustNotes.trim()) {
      setError({
        code: 'VAL-003',
        title: 'Justificación obligatoria',
        message:
          'Todo ajuste manual requiere una justificación detallada para el historial de auditoría.',
        severity: 'warning',
      })
      return
    }

    setError(null)
    const trimmedNotes = adjustNotes.trim()
    const { isoDate, displayDate } = createTimestampInfo()
    adjustStock(adjustCode, adjustDirection, qty, adjustReason, trimmedNotes)

    setAdjustmentHistory((prev) => [
      {
        id: generateUuidV7(),
        isoDate,
        displayDate,
        partCode: selectedAdjustOption.code,
        partLabel: `${selectedAdjustOption.code} — ${selectedAdjustOption.name}`,
        direction: adjustDirection,
        qty,
        reason: adjustReason,
        notes: trimmedNotes,
        responsible: responsibleLabel,
      },
      ...prev,
    ])
    setAdjustmentFilter((prev) => ({ ...prev, page: 1 }))

    setNotice(
      `Ajuste (${adjustDirection === 'ENTRADA' ? 'Entrada' : 'Salida'}) de ${qty} uds en ${adjustCode} registrado en el historial de auditoría.`,
    )
    setAdjustNotes('')
  }

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1622] bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Recepción de Mercancía, Transferencias y Ajustes
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Entradas contra orden de compra, traslados internos entre almacenes
            y ajustes auditados.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Movimientos de Inventario"
          className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1"
        >
          {(
            [
              { id: 'RECEPCION', label: 'Recepción de Compras' },
              { id: 'TRANSFERENCIA', label: 'Transferencias entre Almacenes' },
              { id: 'AJUSTE', label: 'Ajustes de Inventario' },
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
                  setError(null)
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

      {error && (
        <HomologatedErrorAlert
          error={error}
          onDismiss={() => setError(null)}
        />
      )}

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

      {/* Pestaña 1: Recepción de Compras */}
      {activeTab === 'RECEPCION' && (
        <div className="space-y-5">
          <form
            onSubmit={handleReceptionSubmit}
            className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <PackagePlus className="h-4 w-4 text-[#7A1622]" />
                <h2 className="text-sm font-bold text-slate-900">
                  Acta de Recepción por Orden de Compra
                </h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
                {receptionItems.length} ítems · {totalReceptionUnits} uds a
                ingresar
              </span>
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Orden de Compra
                </span>
                <select
                  value={poNumber}
                  onChange={(e) => handlePoChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                >
                  {receivableOrders.map((po) => (
                    <option key={po.id} value={po.poNumber}>
                      {po.poNumber} — {po.supplierName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Nro. Factura / Guía Proveedor *
                </span>
                <input
                  type="text"
                  value={supplierInvoice}
                  onChange={(e) => setSupplierInvoice(e.target.value)}
                  placeholder="Ej. FAC-PROV-8842"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-[#0D9488]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Ítems de la Orden de Compra
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddEmptyReceptionRow}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1622] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#61111B]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>+ Agregar repuesto</span>
                </button>

                <button
                  type="button"
                  onClick={() => openQuickCreateModal('', null)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D9488] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D9488] transition-colors hover:bg-[#0D9488]/10"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>+ Crear repuesto nuevo</span>
                </button>
              </div>
            </div>

            <div className="max-h-[340px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="min-w-[290px] px-3.5 py-2.5">
                      Código y Repuesto
                    </th>
                    <th className="min-w-[240px] px-3.5 py-2.5">
                      Ubicación física destino
                    </th>
                    <th className="px-3.5 py-2.5 text-right">
                      Cantidad Pedida
                    </th>
                    <th className="px-3.5 py-2.5 text-right">
                      Cantidad Recibida
                    </th>
                    <th className="px-3.5 py-2.5 text-center">Quitar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {receptionItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        No hay repuestos en esta planilla. Usa{' '}
                        <span className="font-semibold text-slate-700">
                          + Agregar repuesto
                        </span>{' '}
                        o{' '}
                        <span className="font-semibold text-[#0D9488]">
                          + Crear repuesto nuevo
                        </span>
                        .
                      </td>
                    </tr>
                  ) : (
                    receptionItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-2.5">
                          <ProductCombobox
                            compact
                            options={productOptions}
                            value={item.code}
                            onChange={(code) =>
                              handleSelectRowProduct(item.id, code)
                            }
                            onQuickCreate={(prefill) =>
                              openQuickCreateModal(prefill, item.id)
                            }
                            ariaLabel="Buscar repuesto en planilla de recepción"
                          />
                        </td>
                        <td className="px-3.5 py-2.5">
                          <select
                            aria-label={`Ubicación destino para ${item.code || 'nueva fila'}`}
                            value={item.location}
                            onChange={(e) =>
                              handleUpdateReceptionItem(item.id, {
                                location: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                          >
                            {WAREHOUSE_LOCATIONS.map((loc) => (
                              <option key={loc} value={loc}>
                                {loc}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-700">
                            {item.orderedQty}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <input
                            type="number"
                            min="1"
                            aria-label={`Cantidad recibida para ${item.code || 'nueva fila'}`}
                            value={item.receivedQty}
                            onChange={(e) =>
                              handleUpdateReceptionItem(item.id, {
                                receivedQty: e.target.value,
                              })
                            }
                            className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900"
                          />
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveReceptionItem(item.id)}
                            aria-label="Quitar fila de la planilla"
                            className="inline-flex rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-500">
                Al confirmar, las cantidades recibidas se sumarán al inventario
                en la ubicación indicada.
              </p>
              <button
                type="submit"
                className="rounded-lg bg-[#7A1622] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#61111B]"
              >
                Confirmar Recepción de Mercancía
              </button>
            </div>
          </form>

          {/* Historial inferior: Últimas Recepciones Registradas */}
          <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-[#0D9488]" />
              <h2 className="text-sm font-bold text-slate-900">
                Últimas Recepciones Registradas
              </h2>
            </div>

            <HistoryToolbar
              filter={receptionFilter}
              onChange={(patch) =>
                setReceptionFilter((prev) => ({ ...prev, ...patch }))
              }
            />

            <div className="max-h-[380px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3.5 py-2.5">Fecha</th>
                    <th className="px-3.5 py-2.5">N° Orden</th>
                    <th className="px-3.5 py-2.5">Factura Proveedor</th>
                    <th className="px-3.5 py-2.5 text-right">
                      Total Ítems / Unidades
                    </th>
                    <th className="px-3.5 py-2.5">Responsable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {paginatedReceptions.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        No hay recepciones que coincidan con el filtro aplicado.
                      </td>
                    </tr>
                  ) : (
                    paginatedReceptions.rows.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-600">
                          {rec.displayDate}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono font-bold text-[#7A1622]">
                          {rec.poNumber}
                        </td>
                        <td className="px-3.5 py-2.5 font-medium text-slate-800">
                          {rec.supplierInvoice}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                          {rec.itemsCount} ítems · +{rec.totalUnits} uds
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600">
                          {rec.responsible}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <HistoryPaginationFooter
              startIdx={paginatedReceptions.startIdx}
              endIdx={paginatedReceptions.endIdx}
              totalCount={paginatedReceptions.totalCount}
              currentPage={paginatedReceptions.currentPage}
              totalPages={paginatedReceptions.totalPages}
              pageSize={receptionFilter.pageSize}
              onPageChange={(page) =>
                setReceptionFilter((prev) => ({ ...prev, page }))
              }
              onPageSizeChange={(pageSize) =>
                setReceptionFilter((prev) => ({ ...prev, pageSize, page: 1 }))
              }
            />
          </section>
        </div>
      )}

      {/* Pestaña 2: Transferencias entre Almacenes */}
      {activeTab === 'TRANSFERENCIA' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleTransferSubmit}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
          >
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-[#0D9488]" />
              <h2 className="text-sm font-bold text-slate-900">
                Transferencia Interna entre Almacenes
              </h2>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <span className="block font-semibold text-slate-700">
                  Repuesto
                </span>
                <ProductCombobox
                  options={productOptions}
                  value={transferCode}
                  onChange={setTransferCode}
                  onQuickCreate={(prefill) =>
                    openQuickCreateModal(prefill, null)
                  }
                  ariaLabel="Buscar repuesto para transferir"
                />
                {selectedTransferOption && (
                  <p className="mt-1 rounded-lg bg-[#F8F9FA] px-2.5 py-1.5 text-[11px] text-slate-600">
                    Ubicación actual:{' '}
                    <span className="font-semibold text-slate-800">
                      {selectedTransferOption.location}
                    </span>{' '}
                    · Stock físico:{' '}
                    <span className="font-bold text-[#0D9488]">
                      {selectedTransferOption.physicalStock} uds
                    </span>
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Origen</span>
                  <select
                    value={originLoc}
                    onChange={(e) => setOriginLoc(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  >
                    {ZONE_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Destino</span>
                  <select
                    value={destLoc}
                    onChange={(e) => setDestLoc(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  >
                    {ZONE_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Cantidad a trasladar
                </span>
                <input
                  type="number"
                  min="1"
                  value={transferQty}
                  onChange={(e) => setTransferQty(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono font-semibold text-slate-900"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#7A1622] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#61111B]"
            >
              Ejecutar Transferencia
            </button>
          </form>

          <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#0D9488]" />
                <h2 className="text-sm font-bold text-slate-900">
                  Historial de Transferencias Internas
                </h2>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                {paginatedTransfers.totalCount} registros
              </span>
            </div>

            <HistoryToolbar
              filter={transferFilter}
              onChange={(patch) =>
                setTransferFilter((prev) => ({ ...prev, ...patch }))
              }
            />

            <div className="max-h-[460px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Código</th>
                    <th className="px-3 py-2.5">Fecha</th>
                    <th className="px-3 py-2.5">Repuesto</th>
                    <th className="px-3 py-2.5 text-right">Cant.</th>
                    <th className="px-3 py-2.5">Ruta (Origen → Destino)</th>
                    <th className="px-3 py-2.5">Responsable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {paginatedTransfers.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        No hay transferencias que coincidan con el filtro
                        aplicado.
                      </td>
                    </tr>
                  ) : (
                    paginatedTransfers.rows.map((trf) => (
                      <tr key={trf.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 font-mono font-bold text-[#7A1622]">
                          {trf.transferCode}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">
                          {trf.displayDate}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-800">
                          {trf.partLabel}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                          {trf.qty}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {trf.route}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {trf.responsible}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <HistoryPaginationFooter
              startIdx={paginatedTransfers.startIdx}
              endIdx={paginatedTransfers.endIdx}
              totalCount={paginatedTransfers.totalCount}
              currentPage={paginatedTransfers.currentPage}
              totalPages={paginatedTransfers.totalPages}
              pageSize={transferFilter.pageSize}
              onPageChange={(page) =>
                setTransferFilter((prev) => ({ ...prev, page }))
              }
              onPageSizeChange={(pageSize) =>
                setTransferFilter((prev) => ({ ...prev, pageSize, page: 1 }))
              }
            />
          </section>
        </div>
      )}

      {/* Pestaña 3: Ajustes de Inventario */}
      {activeTab === 'AJUSTE' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleAdjustmentSubmit}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
          >
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#7A1622]" />
              <h2 className="text-sm font-bold text-slate-900">
                Ajuste Manual de Existencias
              </h2>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <span className="block font-semibold text-slate-700">
                  Repuesto
                </span>
                <ProductCombobox
                  options={productOptions}
                  value={adjustCode}
                  onChange={setAdjustCode}
                  onQuickCreate={(prefill) =>
                    openQuickCreateModal(prefill, null)
                  }
                  ariaLabel="Buscar repuesto para ajustar"
                />
                {selectedAdjustOption && (
                  <p className="mt-1 rounded-lg bg-[#F8F9FA] px-2.5 py-1.5 text-[11px] text-slate-600">
                    Existencia física actual:{' '}
                    <span className="font-bold text-[#0D9488]">
                      {selectedAdjustOption.physicalStock} uds
                    </span>{' '}
                    · {selectedAdjustOption.location}
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Tipo</span>
                  <select
                    value={adjustDirection}
                    onChange={(e) =>
                      setAdjustDirection(
                        e.target.value as 'ENTRADA' | 'SALIDA',
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  >
                    <option value="SALIDA">Salida</option>
                    <option value="ENTRADA">Entrada</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Cantidad</span>
                  <input
                    type="number"
                    min="1"
                    value={adjustQty}
                    onChange={(e) => setAdjustQty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono font-semibold text-slate-900"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Motivo tipificado
                </span>
                <select
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                >
                  {ADJUSTMENT_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  Justificación obligatoria *
                </span>
                <textarea
                  rows={3}
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder="Describe el motivo detallado del ajuste..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#7A1622] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#61111B]"
            >
              Registrar Ajuste
            </button>
          </form>

          <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#0D9488]" />
                <h2 className="text-sm font-bold text-slate-900">
                  Historial de Ajustes Registrados
                </h2>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                {paginatedAdjustments.totalCount} registros
              </span>
            </div>

            <HistoryToolbar
              filter={adjustmentFilter}
              onChange={(patch) =>
                setAdjustmentFilter((prev) => ({ ...prev, ...patch }))
              }
            />

            <div className="max-h-[460px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-100">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Fecha</th>
                    <th className="px-3 py-2.5">Repuesto</th>
                    <th className="px-3 py-2.5">Tipo</th>
                    <th className="px-3 py-2.5 text-right">Cant.</th>
                    <th className="px-3 py-2.5">Motivo y Justificación</th>
                    <th className="px-3 py-2.5">Responsable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {paginatedAdjustments.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        No hay ajustes que coincidan con el filtro aplicado.
                      </td>
                    </tr>
                  ) : (
                    paginatedAdjustments.rows.map((adj) => {
                      const isEntry = adj.direction === 'ENTRADA'
                      return (
                        <tr key={adj.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">
                            {adj.displayDate}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-slate-800">
                            {adj.partLabel}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                isEntry
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-red-50 text-red-700'
                              }`}
                            >
                              {isEntry ? 'Entrada' : 'Salida'}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                            {adj.qty}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-slate-800">
                              {adj.reason}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {adj.notes}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {adj.responsible}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            <HistoryPaginationFooter
              startIdx={paginatedAdjustments.startIdx}
              endIdx={paginatedAdjustments.endIdx}
              totalCount={paginatedAdjustments.totalCount}
              currentPage={paginatedAdjustments.currentPage}
              totalPages={paginatedAdjustments.totalPages}
              pageSize={adjustmentFilter.pageSize}
              onPageChange={(page) =>
                setAdjustmentFilter((prev) => ({ ...prev, page }))
              }
              onPageSizeChange={(pageSize) =>
                setAdjustmentFilter((prev) => ({ ...prev, pageSize, page: 1 }))
              }
            />
          </section>
        </div>
      )}

      {/* Modal: Alta Rápida en Catálogo */}
      {quickCreateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-create-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3
                  id="quick-create-title"
                  className="text-sm font-bold text-slate-900"
                >
                  Alta Rápida en Catálogo
                </h3>
                <p className="text-xs text-slate-500">
                  Registra el repuesto en memoria e insértalo en la operación
                  actual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickCreateOpen(false)}
                aria-label="Cerrar modal de alta rápida"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleQuickCreateSubmit} className="space-y-4 p-5">
              {quickError && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                  {quickError}
                </div>
              )}

              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Código del repuesto *
                  </span>
                  <input
                    type="text"
                    value={quickCode}
                    onChange={(e) => setQuickCode(e.target.value)}
                    placeholder="Ej. FRN-KIA-1120"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Código OEM
                  </span>
                  <input
                    type="text"
                    value={quickOemCode}
                    onChange={(e) => setQuickOemCode(e.target.value)}
                    placeholder="Opcional (ej. 58101-1RA00)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-slate-700">
                  Nombre / Descripción del repuesto *
                </span>
                <input
                  type="text"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder="Ej. Juego de pastillas de freno delanteras Kia Rio"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </label>

              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Marca</span>
                  <input
                    type="text"
                    value={quickBrand}
                    onChange={(e) => setQuickBrand(e.target.value)}
                    placeholder="Ej. Brembo / Bosch / Mobis"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Gama</span>
                  <select
                    value={quickGama}
                    onChange={(e) =>
                      setQuickGama(e.target.value as ProductGama)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  >
                    <option value="OEM">OEM</option>
                    <option value="Aftermarket">Aftermarket</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Costo Unitario (USD) *
                  </span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={quickCostUsd}
                    onChange={(e) => setQuickCostUsd(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">
                    Ubicación física destino
                  </span>
                  <select
                    value={quickLocation}
                    onChange={(e) => setQuickLocation(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  >
                    {WAREHOUSE_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setQuickCreateOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B7D72]"
                >
                  Guardar y agregar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
