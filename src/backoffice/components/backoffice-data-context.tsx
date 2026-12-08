import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { generateUuidV7 } from '../../common/utils/uuid'
import {
  INITIAL_B2B_ACCOUNTS,
  INITIAL_B2B_REQUESTS,
  INITIAL_BCV_HISTORY,
  INITIAL_FISCAL_INVOICES,
  INITIAL_REPORTED_PAYMENTS,
} from '../data/mock-finance'
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_INVENTORY_STOCK,
  INITIAL_KARDEX_MOVEMENTS,
  INITIAL_PURCHASE_ORDERS,
  INITIAL_PURCHASE_SUGGESTIONS,
  INITIAL_QUARANTINE_ITEMS,
  INITIAL_RMA_REQUESTS,
  INITIAL_SUPPLIERS,
  INITIAL_SYSTEM_USERS,
} from '../data/mock-inventory-system'
import {
  INITIAL_CATALOG_PRODUCTS,
  INITIAL_WEB_ORDERS,
} from '../data/mock-operations'
import type { InternalRole } from '../types/auth'
import type {
  B2bAccount,
  B2bCreditRequest,
  BcvRateHistoryEntry,
  CreditInvoiceStatus,
  FiscalInvoiceRecord,
  ReportedPayment,
} from '../types/finance'
import type {
  AuditLogEntry,
  InventoryStockRow,
  KardexMovement,
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseSuggestion,
  QuarantineItem,
  RmaRequest,
  SupplierRecord,
  SystemUserRecord,
} from '../types/inventory-system'
import type { CatalogProduct, WebOrder, WebOrderStatus } from '../types/operations'
import { useBackofficeAuth } from './backoffice-auth-store'
import {
  BackofficeDataContext,
  type BackofficeDataContextValue,
  type OfflineConflictRecord,
  type OfflineConflictStockIssue,
  type OfflinePosTransaction,
  type PrefilledCreditNote,
  type SystemParams,
} from './backoffice-data-store'

/**
 * Proveedor centralizado de estado operativo del Backoffice (BO-01 a BO-12)
 * con sincronización automática de cola offline (RNF-04) y trazabilidad en AuditLog.
 */
export function BackofficeDataProvider({ children }: { children: ReactNode }) {
  const { user, bcvRate, updateBcvRate, connectionStatus } = useBackofficeAuth()

  const [products, setProducts] = useState<CatalogProduct[]>(() => [
    ...INITIAL_CATALOG_PRODUCTS,
  ])
  const [orders, setOrders] = useState<WebOrder[]>(() => [
    ...INITIAL_WEB_ORDERS,
  ])
  const [payments, setPayments] = useState<ReportedPayment[]>(() => [
    ...INITIAL_REPORTED_PAYMENTS,
  ])
  const [bcvHistory, setBcvHistory] = useState<BcvRateHistoryEntry[]>(() => [
    ...INITIAL_BCV_HISTORY,
  ])
  const [invoices, setInvoices] = useState<FiscalInvoiceRecord[]>(() => [
    ...INITIAL_FISCAL_INVOICES,
  ])
  const [prefilledCreditNote, setPrefilledCreditNote] =
    useState<PrefilledCreditNote | null>(null)
  const [b2bAccounts, setB2bAccounts] = useState<B2bAccount[]>(() => [
    ...INITIAL_B2B_ACCOUNTS,
  ])
  const [b2bRequests, setB2bRequests] = useState<B2bCreditRequest[]>(() => [
    ...INITIAL_B2B_REQUESTS,
  ])
  const [stockRows, setStockRows] = useState<InventoryStockRow[]>(() => [
    ...INITIAL_INVENTORY_STOCK,
  ])
  const [kardex, setKardex] = useState<KardexMovement[]>(() => [
    ...INITIAL_KARDEX_MOVEMENTS,
  ])
  const [purchaseSuggestions, setPurchaseSuggestions] = useState<
    PurchaseSuggestion[]
  >(() => [...INITIAL_PURCHASE_SUGGESTIONS])
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(() => [
    ...INITIAL_PURCHASE_ORDERS,
  ])
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>(() => [
    ...INITIAL_SUPPLIERS,
  ])
  const [rmaRequests, setRmaRequests] = useState<RmaRequest[]>(() => [
    ...INITIAL_RMA_REQUESTS,
  ])
  const [quarantineItems, setQuarantineItems] = useState<QuarantineItem[]>(
    () => [...INITIAL_QUARANTINE_ITEMS],
  )
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => [
    ...INITIAL_AUDIT_LOGS,
  ])
  const [systemUsers, setSystemUsers] = useState<SystemUserRecord[]>(() => [
    ...INITIAL_SYSTEM_USERS,
  ])
  const [systemParams, setSystemParams] = useState<SystemParams>({
    reservationMinutes: 120,
    minMarginPercent: 20,
  })
  const [offlinePosQueue, setOfflinePosQueue] = useState<
    OfflinePosTransaction[]
  >([])
  const [offlineConflicts, setOfflineConflicts] = useState<
    OfflineConflictRecord[]
  >([])
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false)
  const posAiAddHandlerRef = useRef<((product: CatalogProduct) => void) | null>(
    null,
  )
  const [dailySalesUsd, setDailySalesUsd] = useState('4280.50')
  const [lastSyncNotice, setLastSyncNotice] = useState<string | null>(null)

  const appendAuditLog = useCallback(
    (action: string, entity: string, diffSummary: string) => {
      setAuditLogs((prev) => [
        {
          id: generateUuidV7(),
          timestamp: new Date().toLocaleTimeString('es-VE', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          userEmail: user?.email ?? 'sistema@karsys.com',
          role: user?.role ?? 'ADMIN_SISTEMA',
          action,
          entity,
          diffSummary,
          ipAddress: '192.168.10.15',
        },
        ...prev,
      ])
    },
    [user],
  )

  const applyPosTransactionOnline = useCallback(
    (tx: Omit<OfflinePosTransaction, 'queuedAt'>) => {
      const isDirectSale = tx.actionType === 'COBRO_DIRECTO'

      setStockRows((prev) =>
        prev.map((row) => {
          const matched = tx.items.find((item) => item.sku === row.sku)
          if (!matched) {
            return row
          }
          return isDirectSale
            ? {
                ...row,
                physicalTotal: Math.max(0, row.physicalTotal - matched.quantity),
              }
            : {
                ...row,
                reserved: row.reserved + matched.quantity,
              }
        }),
      )

      setKardex((prev) => {
        const newMovements: KardexMovement[] = tx.items.map((item) => ({
          id: generateUuidV7(),
          sku: item.sku,
          date: 'Ahora mismo',
          type: isDirectSale ? 'VENTA' : 'RESERVA',
          quantityDelta: -item.quantity,
          resultingBalance: 0,
          referenceDoc: `POS-${tx.idempotencyKey.slice(0, 8).toUpperCase()}`,
          userEmail: user?.email ?? 'vendedor@karsys.com',
        }))
        return [...newMovements, ...prev]
      })

      if (isDirectSale) {
        setInvoices((prev) => [
          {
            id: generateUuidV7(),
            invoiceNumber: 'PENDIENTE',
            orderNumber: `POS-${tx.idempotencyKey.slice(0, 8).toUpperCase()}`,
            customerName: tx.customerName,
            rif: tx.customerType === 'Natural' ? 'V-00000000-0' : 'J-00000000-0',
            subtotalUsd: tx.subtotalUsd,
            ivaUsd: tx.ivaUsd,
            appliesIgtf: false,
            igtfUsd: '0.00',
            totalUsd: tx.totalUsd,
            status: 'POR_FACTURAR',
            notes: [],
          },
          ...prev,
        ])

        setDailySalesUsd((prev) =>
          (Number(prev) + Number(tx.totalUsd)).toFixed(2),
        )
      }
    },
    [user],
  )

  // Sincronización automática cuando connectionStatus pasa de OFFLINE a ONLINE
  const prevConnectionRef = useRef(connectionStatus)
  useEffect(() => {
    const prev = prevConnectionRef.current
    prevConnectionRef.current = connectionStatus

    if (prev === 'OFFLINE' && connectionStatus === 'ONLINE' && offlinePosQueue.length > 0) {
      const timer = window.setTimeout(() => {
        let syncedCount = 0
        const detectedConflicts: OfflineConflictRecord[] = []

        for (const tx of offlinePosQueue) {
          const stockIssues: OfflineConflictStockIssue[] = []
          for (const item of tx.items) {
            const row = stockRows.find((r) => r.sku === item.sku)
            const availableSellable = row
              ? Math.max(
                  0,
                  row.physicalTotal - row.reserved - row.damaged - row.custody,
                )
              : 0
            if (availableSellable < item.quantity) {
              stockIssues.push({
                sku: item.sku,
                name: item.name,
                requestedQty: item.quantity,
                availableSellable,
              })
            }
          }

          const cachedRate = tx.cachedBcvRate ?? bcvRate.rate
          const hasRateDiff =
            Math.abs(Number(cachedRate) - Number(bcvRate.rate)) > 0.001

          if (stockIssues.length === 0 && !hasRateDiff) {
            applyPosTransactionOnline(tx)
            syncedCount += 1
          } else {
            detectedConflicts.push({
              id: tx.idempotencyKey,
              transaction: tx,
              type:
                stockIssues.length > 0 && hasRateDiff
                  ? 'BOTH'
                  : stockIssues.length > 0
                    ? 'STOCK'
                    : 'RATE',
              status: 'PENDING_REVIEW',
              stockIssues,
              cachedBcvRate: cachedRate,
              currentBcvRate: bcvRate.rate,
              ...(stockIssues.length > 0
                ? {
                    conflictingOrderNumber: 'PED-2026-0152',
                    conflictingCustomer: 'Carlos Mendoza (Tienda Web)',
                    conflictingPaymentStatus: 'Pago Verificado',
                  }
                : {}),
            })
          }
        }

        setOfflinePosQueue([])
        if (detectedConflicts.length > 0) {
          setOfflineConflicts((prevConflicts) => [
            ...detectedConflicts,
            ...prevConflicts,
          ])
        }

        appendAuditLog(
          'Sincronización Offline',
          'Cola de Contingencia POS',
          `Sincronizadas ${syncedCount} operación(es) · En revisión por conflicto: ${detectedConflicts.length}`,
        )

        if (detectedConflicts.length > 0) {
          setLastSyncNotice(
            `Reconexión completada: ${syncedCount} operación(es) aplicadas y ${detectedConflicts.length} operación(es) requieren revisión por diferencia de stock o tasa BCV.`,
          )
        } else {
          setLastSyncNotice(
            `Se sincronizaron automáticamente ${syncedCount} operación(es) encoladas durante el modo sin conexión.`,
          )
        }
      }, 0)

      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [
    connectionStatus,
    offlinePosQueue,
    stockRows,
    bcvRate.rate,
    applyPosTransactionOnline,
    appendAuditLog,
  ])

  const upsertProduct = useCallback(
    (product: CatalogProduct, isEdit: boolean) => {
      setProducts((prev) =>
        isEdit
          ? prev.map((item) => (item.id === product.id ? product : item))
          : [product, ...prev],
      )
      if (!isEdit) {
        const locationParts = product.warehouseLocation
          .split('·')
          .map((part) => part.trim())
        setStockRows((prev) => {
          if (prev.some((row) => row.sku === product.sku)) {
            return prev
          }
          const newStockRow: InventoryStockRow = {
            id: generateUuidV7(),
            sku: product.sku,
            name: product.name,
            warehouse: locationParts[0] || 'Almacén A',
            aisle: locationParts[1] || 'Pasillo 01',
            shelf: locationParts[2] || 'Estante A',
            level: locationParts[3] || 'Nivel 1',
            physicalTotal: product.stockAvailable,
            reserved: 0,
            damaged: 0,
            custody: 0,
            reorderPoint: 5,
          }
          return [newStockRow, ...prev]
        })
      }
      appendAuditLog(
        isEdit ? 'MODIFICACION_CODIGO' : 'CREACION_CODIGO',
        `Product (${product.sku})`,
        `Precio venta: ${product.priceUsd} USD · Activo: ${product.isActive ? 'Sí' : 'No'}`,
      )
    },
    [appendAuditLog],
  )

  const approvePayment = useCallback(
    (paymentId: string, idempotencyKey: string) => {
      const target = payments.find((p) => p.id === paymentId)
      if (!target) {
        return
      }
      setPayments((prev) =>
        prev.map((item) =>
          item.id === paymentId ? { ...item, status: 'VERIFIED' } : item,
        ),
      )
      setOrders((prev) =>
        prev.map((order) =>
          order.orderNumber === target.orderNumber
            ? {
                ...order,
                paymentStatus: 'VERIFIED',
                status: 'LISTO_PICKING',
              }
            : order,
        ),
      )
      appendAuditLog(
        'CONCILIACION_PAGO',
        `Payment (${target.reference})`,
        `Orden ${target.orderNumber}: REPORTED -> VERIFIED (${idempotencyKey.slice(0, 8)})`,
      )
    },
    [payments, appendAuditLog],
  )

  const observePayment = useCallback(
    (paymentId: string, reason: string) => {
      const target = payments.find((p) => p.id === paymentId)
      if (!target) {
        return
      }
      setPayments((prev) =>
        prev.map((item) =>
          item.id === paymentId
            ? { ...item, status: 'OBSERVED', observationReason: reason }
            : item,
        ),
      )
      setOrders((prev) =>
        prev.map((order) =>
          order.orderNumber === target.orderNumber
            ? { ...order, paymentStatus: 'OBSERVED' }
            : order,
        ),
      )
      appendAuditLog(
        'OBSERVACION_PAGO',
        `Payment (${target.reference})`,
        `Orden ${target.orderNumber}: Observado (${reason})`,
      )
    },
    [payments, appendAuditLog],
  )

  const updateManualBcvRate = useCallback(
    (newRate: string) => {
      const oldRate = bcvRate.rate
      updateBcvRate(newRate)
      setBcvHistory((prev) => [
        {
          id: generateUuidV7(),
          rate: newRate,
          updatedAt: 'Ahora mismo',
          source: 'Respaldo manual (AuditLog)',
          updatedBy: user?.email ?? 'Cajero',
        },
        ...prev,
      ])
      appendAuditLog(
        'ACTUALIZACION_TASA_BCV',
        'ExchangeRate',
        `${oldRate} -> ${newRate} Bs./USD`,
      )
    },
    [bcvRate.rate, updateBcvRate, user, appendAuditLog],
  )

  const submitPosSale = useCallback(
    (tx: Omit<OfflinePosTransaction, 'queuedAt'> & { isOffline: boolean }) => {
      if (tx.isOffline) {
        setOfflinePosQueue((prev) => [
          ...prev,
          {
            idempotencyKey: tx.idempotencyKey,
            actionType: tx.actionType,
            customerName: tx.customerName,
            customerType: tx.customerType,
            items: tx.items,
            subtotalUsd: tx.subtotalUsd,
            ivaUsd: tx.ivaUsd,
            totalUsd: tx.totalUsd,
            cachedBcvRate: tx.cachedBcvRate ?? bcvRate.rate,
            queuedAt: new Date().toISOString(),
          },
        ])
        appendAuditLog(
          'ENCOLADO_OFFLINE_POS',
          `Sale (${tx.idempotencyKey.slice(0, 8)})`,
          `${tx.actionType} por ${tx.totalUsd} USD encolado localmente (RNF-04)`,
        )
        return
      }

      applyPosTransactionOnline(tx)
      appendAuditLog(
        tx.actionType === 'COBRO_DIRECTO' ? 'VENTA_POS' : 'RESERVA_POS',
        `Sale (${tx.idempotencyKey.slice(0, 8)})`,
        `${tx.customerName} · Total: ${tx.totalUsd} USD`,
      )
    },
    [applyPosTransactionOnline, appendAuditLog, bcvRate.rate],
  )

  const toggleOrderItemPicked = useCallback((orderId: string, sku: string) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) {
          return order
        }
        const nextItems = order.items.map((item) =>
          item.sku === sku ? { ...item, picked: !item.picked } : item,
        )
        const anyPicked = nextItems.some((item) => item.picked)
        const nextStatus: WebOrderStatus =
          order.status === 'DESPACHADO'
            ? 'DESPACHADO'
            : anyPicked
              ? 'EN_PREPARACION'
              : 'LISTO_PICKING'
        return {
          ...order,
          status:
            order.paymentStatus === 'VERIFIED' ? nextStatus : order.status,
          items: nextItems,
        }
      }),
    )
  }, [])

  const dispatchOrder = useCallback(
    (orderId: string, courier: string, trackingNumber: string) => {
      const target = orders.find((o) => o.id === orderId)
      if (!target) {
        return
      }
      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? {
                ...order,
                status: 'DESPACHADO',
                reservationMinutesLeft: 0,
                courier,
                trackingNumber,
              }
            : order,
        ),
      )

      // Descontar stock físico y reservado + registrar en Kardex
      setStockRows((prev) =>
        prev.map((row) => {
          const item = target.items.find((i) => i.sku === row.sku)
          if (!item) {
            return row
          }
          return {
            ...row,
            physicalTotal: Math.max(0, row.physicalTotal - item.quantity),
            reserved: Math.max(0, row.reserved - item.quantity),
          }
        }),
      )

      setKardex((prev) => {
        const entries: KardexMovement[] = target.items.map((item) => ({
          id: generateUuidV7(),
          sku: item.sku,
          date: 'Ahora mismo',
          type: 'VENTA',
          quantityDelta: -item.quantity,
          resultingBalance: 0,
          referenceDoc: target.orderNumber,
          userEmail: user?.email ?? 'despacho@karsys.com',
        }))
        return [...entries, ...prev]
      })

      // Generar registro POR_FACTURAR en BO-06 si no existe
      setInvoices((prev) => {
        const exists = prev.some((inv) => inv.orderNumber === target.orderNumber)
        if (exists) {
          return prev
        }
        const total = Number(target.totalUsd)
        const subtotal = (total / 1.16).toFixed(2)
        const iva = (total - Number(subtotal)).toFixed(2)
        return [
          {
            id: generateUuidV7(),
            invoiceNumber: 'PENDIENTE',
            orderNumber: target.orderNumber,
            customerName: target.customerName,
            rif: 'J-00000000-0',
            subtotalUsd: subtotal,
            ivaUsd: iva,
            appliesIgtf: false,
            igtfUsd: '0.00',
            totalUsd: target.totalUsd,
            status: 'POR_FACTURAR',
            notes: [],
          },
          ...prev,
        ]
      })

      appendAuditLog(
        'DESPACHO_PEDIDO',
        `Order (${target.orderNumber})`,
        `${courier} · Guía: ${trackingNumber}`,
      )
    },
    [orders, user, appendAuditLog],
  )

  const toggleInvoiceIgtf = useCallback((invoiceId: string) => {
    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id !== invoiceId || inv.status !== 'POR_FACTURAR') {
          return inv
        }
        const nextApplies = !inv.appliesIgtf
        const basePlusIva = Number(inv.subtotalUsd) + Number(inv.ivaUsd)
        const nextIgtf = nextApplies
          ? (Math.round(basePlusIva * 0.03 * 100) / 100).toFixed(2)
          : '0.00'
        const nextTotal = (basePlusIva + Number(nextIgtf)).toFixed(2)
        return {
          ...inv,
          appliesIgtf: nextApplies,
          igtfUsd: nextIgtf,
          totalUsd: nextTotal,
        }
      }),
    )
  }, [])

  const emitInvoice = useCallback(
    (invoiceId: string, idempotencyKey: string) => {
      const target = invoices.find((i) => i.id === invoiceId)
      const maxCorrelative = invoices.reduce((max, inv) => {
        if (inv.status !== 'EMITIDA') {
          return max
        }
        const match = /^FAC-(\d+)$/.exec(inv.invoiceNumber)
        if (!match) {
          return max
        }
        return Math.max(max, Number(match[1]))
      }, 1842)
      const nextInvoiceNumber = `FAC-${String(maxCorrelative + 1).padStart(8, '0')}`

      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoiceId
            ? {
                ...inv,
                invoiceNumber: nextInvoiceNumber,
                status: 'EMITIDA',
                issuedAt: 'Ahora mismo',
              }
            : inv,
        ),
      )
      if (target) {
        appendAuditLog(
          'EMISION_FACTURA',
          `Invoice (${nextInvoiceNumber})`,
          `Orden ${target.orderNumber} · Total ${target.totalUsd} USD (${idempotencyKey.slice(0, 8)})`,
        )
      }
    },
    [invoices, appendAuditLog],
  )

  const emitFiscalNote = useCallback(
    (
      invoiceId: string,
      type: 'NC' | 'ND',
      amountUsd: string,
      reason: string,
    ) => {
      const target = invoices.find((i) => i.id === invoiceId)
      const noteNumber = `${type}-${Math.floor(100000 + Math.random() * 900000)}`
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoiceId
            ? {
                ...inv,
                notes: [
                  ...inv.notes,
                  {
                    id: generateUuidV7(),
                    type,
                    number: noteNumber,
                    amountUsd: Number(amountUsd || 0).toFixed(2),
                    reason,
                    createdAt: 'Ahora mismo',
                  },
                ],
              }
            : inv,
        ),
      )
      setPrefilledCreditNote(null)
      if (target) {
        appendAuditLog(
          `EMISION_${type}`,
          `Invoice (${target.invoiceNumber})`,
          `${noteNumber} por ${amountUsd} USD · ${reason}`,
        )
      }
    },
    [invoices, appendAuditLog],
  )

  const registerB2bPayment = useCallback(
    (
      accountId: string,
      invoiceId: string,
      installment: {
        method: string
        destinationAccount: string
        currency: 'USD' | 'VES'
        amountPaidOriginal: string
        exchangeRateBcv: string
        amountAppliedUsd: number
        reference: string
      },
    ) => {
      const target = b2bAccounts.find((a) => a.id === accountId)
      const targetInvoice = target?.creditInvoices.find(
        (inv) => inv.id === invoiceId,
      )
      const nowLabel = new Date().toLocaleString('es-VE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })

      setB2bAccounts((prev) =>
        prev.map((acc) => {
          if (acc.id !== accountId) {
            return acc
          }
          const updatedInvoices = acc.creditInvoices.map((inv) => {
            if (inv.id !== invoiceId) {
              return inv
            }
            const applied = Math.min(
              Number(inv.remainingAmountUsd),
              installment.amountAppliedUsd,
            )
            const nextPaid = Number(inv.paidAmountUsd) + applied
            const nextRemaining = Math.max(
              0,
              Number(inv.remainingAmountUsd) - applied,
            )
            const nextStatus: CreditInvoiceStatus =
              nextRemaining <= 0.005
                ? 'Saldada'
                : inv.status === 'Vencida'
                  ? 'Vencida'
                  : 'Abonada Parcial'

            return {
              ...inv,
              paidAmountUsd: nextPaid.toFixed(2),
              remainingAmountUsd: nextRemaining.toFixed(2),
              status: nextStatus,
              installments: [
                {
                  id: generateUuidV7(),
                  date: nowLabel,
                  method: installment.method,
                  destinationAccount: installment.destinationAccount,
                  currency: installment.currency,
                  amountPaidOriginal: installment.amountPaidOriginal,
                  exchangeRateBcv: installment.exchangeRateBcv,
                  amountAppliedUsd: applied.toFixed(2),
                  reference: installment.reference,
                },
                ...inv.installments,
              ],
            }
          })

          const nextBalance = updatedInvoices.reduce(
            (sum, inv) => sum + Number(inv.remainingAmountUsd),
            0,
          )
          const hasOverdue = updatedInvoices.some(
            (inv) => inv.status === 'Vencida' && Number(inv.remainingAmountUsd) > 0,
          )
          const cleared = nextBalance <= 0.005 || !hasOverdue

          return {
            ...acc,
            creditInvoices: updatedInvoices,
            balanceUsd: nextBalance.toFixed(2),
            overdueDays: cleared ? 0 : acc.overdueDays,
            isBlockedByMora: cleared ? false : acc.isBlockedByMora,
          }
        }),
      )

      if (target) {
        appendAuditLog(
          'ABONO_FACTURA_CXC',
          `Invoice (${targetInvoice?.invoiceNumber ?? invoiceId})`,
          `${target.companyName} · ${installment.amountAppliedUsd.toFixed(2)} USD · ${installment.method} · Ref. ${installment.reference || 'N/A'}`,
        )
      }
    },
    [b2bAccounts, appendAuditLog],
  )

  const temporaryUnlockB2b = useCallback(
    (accountId: string) => {
      const target = b2bAccounts.find((a) => a.id === accountId)
      setB2bAccounts((prev) =>
        prev.map((acc) =>
          acc.id === accountId ? { ...acc, isBlockedByMora: false } : acc,
        ),
      )
      if (target) {
        appendAuditLog(
          'DESBLOQUEO_TEMPORAL_B2B',
          `B2BAccount (${target.companyName})`,
          'Desbloqueo excepcional 24h autorizado',
        )
      }
    },
    [b2bAccounts, appendAuditLog],
  )

  const decideB2bRequest = useCallback(
    (requestId: string, decision: 'APROBADO' | 'RECHAZADO') => {
      const req = b2bRequests.find((r) => r.id === requestId)
      if (!req) {
        return
      }
      setB2bRequests((prev) =>
        prev.map((item) =>
          item.id === requestId ? { ...item, status: decision } : item,
        ),
      )
      if (decision === 'APROBADO') {
        setB2bAccounts((prev) => [
          {
            id: generateUuidV7(),
            companyName: req.companyName,
            rif: req.rif,
            creditLimitUsd: req.requestedLimitUsd,
            balanceUsd: '0.00',
            overdueDays: 0,
            isBlockedByMora: false,
            termDays: req.requestedTermDays,
            creditInvoices: [],
          },
          ...prev,
        ])
      }
      appendAuditLog(
        'EVALUACION_CREDITO_B2B',
        `B2BRequest (${req.companyName})`,
        `Decisión: ${decision} · Cupo: ${req.requestedLimitUsd} USD`,
      )
    },
    [b2bRequests, appendAuditLog],
  )

  const recordCycleCount = useCallback(
    (stockId: string, countedQty: number, notes: string) => {
      const row = stockRows.find((r) => r.id === stockId)
      if (!row) {
        return
      }
      const variance = countedQty - row.physicalTotal
      setStockRows((prev) =>
        prev.map((item) =>
          item.id === stockId ? { ...item, physicalTotal: countedQty } : item,
        ),
      )
      if (variance !== 0) {
        setKardex((prev) => [
          {
            id: generateUuidV7(),
            sku: row.sku,
            date: 'Ahora mismo',
            type: 'AJUSTE',
            quantityDelta: variance,
            resultingBalance: countedQty,
            referenceDoc: `CONTEO-${new Date().getFullYear()}`,
            userEmail: user?.email ?? 'almacen@karsys.com',
          },
          ...prev,
        ])
      }
      appendAuditLog(
        'CONTEO_CICLICO',
        `StockQuant (${row.sku})`,
        `Físico: ${row.physicalTotal} -> ${countedQty} (${notes || 'Sin obs.'})`,
      )
    },
    [stockRows, user, appendAuditLog],
  )

  const recordBatchCycleCount = useCallback(
    (
      entries: ReadonlyArray<{ stockId: string; countedQty: number }>,
      zoneLabel: string,
      notes: string,
    ) => {
      const updatesById = new Map(
        entries.map((entry) => [entry.stockId, entry.countedQty]),
      )
      const newMovements: KardexMovement[] = []
      let adjustedCount = 0

      stockRows.forEach((row) => {
        const nextCount = updatesById.get(row.id)
        if (typeof nextCount !== 'number' || nextCount === row.physicalTotal) {
          return
        }
        adjustedCount += 1
        newMovements.push({
          id: generateUuidV7(),
          sku: row.sku,
          date: 'Ahora mismo',
          type: 'AJUSTE',
          quantityDelta: nextCount - row.physicalTotal,
          resultingBalance: nextCount,
          referenceDoc: `CONTEO-${new Date().getFullYear()}`,
          userEmail: user?.email ?? 'almacen@karsys.com',
        })
      })

      setStockRows((prev) =>
        prev.map((row) => {
          const nextCount = updatesById.get(row.id)
          return typeof nextCount === 'number'
            ? { ...row, physicalTotal: nextCount }
            : row
        }),
      )

      if (newMovements.length > 0) {
        setKardex((prev) => [...newMovements, ...prev])
      }

      appendAuditLog(
        'CONTEO_FISICO_LOTE',
        `Inventory (${zoneLabel})`,
        `${entries.length} ítems revisados · ${adjustedCount} diferencia(s) ajustada(s) (${notes || 'Sin observación'})`,
      )
    },
    [stockRows, user, appendAuditLog],
  )

  const updateSuggestionQty = useCallback((id: string, qty: number) => {
    setPurchaseSuggestions((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, suggestedQty: Math.max(1, qty) } : s,
      ),
    )
  }, [])

  const convertSuggestionToPo = useCallback(
    (suggestionId: string): string | null => {
      const sug = purchaseSuggestions.find((s) => s.id === suggestionId)
      if (!sug) {
        return null
      }
      const poNumber = `OC-2026-${Math.floor(1000 + Math.random() * 9000)}`
      const totalUsd = (sug.suggestedQty * Number(sug.unitCostUsd)).toFixed(2)
      setPurchaseSuggestions((prev) =>
        prev.map((item) =>
          item.id === suggestionId ? { ...item, converted: true } : item,
        ),
      )
      setPurchaseOrders((prev) => [
        {
          id: generateUuidV7(),
          poNumber,
          supplierName: sug.supplierName,
          status: 'BORRADOR',
          totalUsd,
          createdAt: 'Ahora mismo',
          itemsCount: 1,
        },
        ...prev,
      ])
      appendAuditLog(
        'CONVERSION_SUGERENCIA_IA_OC',
        `PurchaseOrder (${poNumber})`,
        `SKU ${sug.sku} · ${sug.suggestedQty} uds · Total ${totalUsd} USD`,
      )
      return poNumber
    },
    [purchaseSuggestions, appendAuditLog],
  )

  const createPurchaseOrder = useCallback(
    (params: {
      supplierName: string
      supplierRif: string
      paymentCondition: string
      notes: string
      items: ReadonlyArray<PurchaseOrderItem>
      suggestionIdsToMark?: ReadonlyArray<string>
    }): PurchaseOrder => {
      const maxSeq = purchaseOrders.reduce((max, po) => {
        const match = /(\d+)$/.exec(po.poNumber)
        const num = match ? Number(match[1]) : 92
        return num > max ? num : max
      }, 92)
      const nextPoNumber = `OC-2026-${String(maxSeq + 1).padStart(4, '0')}`
      const totalUsd = params.items
        .reduce((sum, item) => sum + item.qty * Number(item.unitCostUsd || 0), 0)
        .toFixed(2)
      const now = new Date()
      const createdAt = `${now.toLocaleDateString('es-VE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })} ${now.toLocaleTimeString('es-VE', {
        hour: '2-digit',
        minute: '2-digit',
      })}`

      const newOrder: PurchaseOrder = {
        id: generateUuidV7(),
        poNumber: nextPoNumber,
        supplierName: params.supplierName,
        supplierRif: params.supplierRif,
        paymentCondition: params.paymentCondition,
        notes: params.notes,
        status: 'EMITIDA',
        totalUsd,
        createdAt,
        itemsCount: params.items.length,
        items: params.items,
      }

      setPurchaseOrders((prev) => [newOrder, ...prev])

      if (params.suggestionIdsToMark && params.suggestionIdsToMark.length > 0) {
        const markSet = new Set(params.suggestionIdsToMark)
        setPurchaseSuggestions((prev) =>
          prev.map((item) =>
            markSet.has(item.id) ? { ...item, converted: true } : item,
          ),
        )
      }

      appendAuditLog(
        'EMISION_ORDEN_COMPRA',
        `PurchaseOrder (${nextPoNumber})`,
        `Emitida a ${params.supplierName} (${params.items.length} ítems · ${totalUsd} USD)`,
      )

      return newOrder
    },
    [purchaseOrders, appendAuditLog],
  )

  const emitPurchaseOrder = useCallback(
    (poId: string) => {
      const po = purchaseOrders.find((p) => p.id === poId)
      setPurchaseOrders((prev) =>
        prev.map((item) =>
          item.id === poId ? { ...item, status: 'EMITIDA' } : item,
        ),
      )
      if (po) {
        appendAuditLog(
          'EMISION_ORDEN_COMPRA',
          `PurchaseOrder (${po.poNumber})`,
          `Emitida a ${po.supplierName} por ${po.totalUsd} USD`,
        )
      }
    },
    [purchaseOrders, appendAuditLog],
  )

  const addSupplier = useCallback(
    (supplier: Omit<SupplierRecord, 'id'>) => {
      setSuppliers((prev) => [{ ...supplier, id: generateUuidV7() }, ...prev])
      appendAuditLog(
        'ALTA_PROVEEDOR',
        `Supplier (${supplier.rif})`,
        `${supplier.name} · Lead time ${supplier.leadTimeDays}d`,
      )
    },
    [appendAuditLog],
  )

  const receivePurchaseOrder = useCallback(
    (params: {
      poNumber: string
      supplierInvoice: string
      sku: string
      qty: number
      location: string
    }) => {
      const targetRow = stockRows.find((r) => r.sku === params.sku)
      const nextBalance = (targetRow?.physicalTotal ?? 0) + params.qty
      setStockRows((prev) => {
        const exists = prev.some((row) => row.sku === params.sku)
        if (!exists) {
          const locationParts = params.location
            .split('·')
            .map((part) => part.trim())
          return [
            {
              id: generateUuidV7(),
              sku: params.sku,
              name: params.sku,
              warehouse: locationParts[0] || 'Almacén A',
              aisle: locationParts[1] || 'Pasillo 01',
              shelf: locationParts[2] || 'Estante A',
              level: locationParts[3] || 'Nivel 1',
              physicalTotal: params.qty,
              reserved: 0,
              damaged: 0,
              custody: 0,
              reorderPoint: 5,
            },
            ...prev,
          ]
        }
        return prev.map((row) =>
          row.sku === params.sku
            ? { ...row, physicalTotal: row.physicalTotal + params.qty }
            : row,
        )
      })
      setProducts((prev) =>
        prev.map((product) =>
          product.sku === params.sku
            ? { ...product, stockAvailable: product.stockAvailable + params.qty }
            : product,
        ),
      )
      setKardex((prev) => [
        {
          id: generateUuidV7(),
          sku: params.sku,
          date: 'Ahora mismo',
          type: 'COMPRA',
          quantityDelta: params.qty,
          resultingBalance: nextBalance,
          referenceDoc: params.poNumber,
          userEmail: user?.email ?? 'almacen@karsys.com',
        },
        ...prev,
      ])
      setPurchaseOrders((prev) =>
        prev.map((po) =>
          po.poNumber === params.poNumber ? { ...po, status: 'RECIBIDA' } : po,
        ),
      )
      appendAuditLog(
        'RECEPCION_COMPRA',
        `PurchaseOrder (${params.poNumber})`,
        `+${params.qty} uds de ${params.sku} (Guía ${params.supplierInvoice})`,
      )
    },
    [stockRows, user, appendAuditLog],
  )

  const transferStock = useCallback(
    (sku: string, origin: string, dest: string, qty: number) => {
      const row = stockRows.find((r) => r.sku === sku)
      setKardex((prev) => [
        {
          id: generateUuidV7(),
          sku,
          date: 'Ahora mismo',
          type: 'TRANSFERENCIA',
          quantityDelta: 0,
          resultingBalance: row?.physicalTotal ?? 0,
          referenceDoc: `TRF-${Date.now().toString().slice(-4)}`,
          userEmail: user?.email ?? 'almacen@karsys.com',
        },
        ...prev,
      ])
      appendAuditLog(
        'TRANSFERENCIA_INVENTARIO',
        `StockMove (${sku})`,
        `${qty} uds: ${origin} -> ${dest}`,
      )
    },
    [stockRows, user, appendAuditLog],
  )

  const adjustStock = useCallback(
    (
      sku: string,
      direction: 'ENTRADA' | 'SALIDA',
      qty: number,
      reason: string,
      notes: string,
    ) => {
      const delta = direction === 'ENTRADA' ? qty : -qty
      const targetRow = stockRows.find((r) => r.sku === sku)
      const nextBalance = Math.max(0, (targetRow?.physicalTotal ?? 0) + delta)
      setStockRows((prev) =>
        prev.map((row) =>
          row.sku === sku
            ? { ...row, physicalTotal: Math.max(0, row.physicalTotal + delta) }
            : row,
        ),
      )
      setKardex((prev) => [
        {
          id: generateUuidV7(),
          sku,
          date: 'Ahora mismo',
          type: 'AJUSTE',
          quantityDelta: delta,
          resultingBalance: nextBalance,
          referenceDoc: `ADJ-${Date.now().toString().slice(-4)}`,
          userEmail: user?.email ?? 'almacen@karsys.com',
        },
        ...prev,
      ])
      appendAuditLog(
        'AJUSTE_INVENTARIO',
        `StockQuant (${sku})`,
        `${direction} ${qty} uds · Motivo: ${reason} (${notes})`,
      )
    },
    [stockRows, user, appendAuditLog],
  )

  const createWarrantyRequest = useCallback(
    (params: {
      invoiceNumber: string
      customerName: string
      sku: string
      productName: string
      quantity: number
      reasonType: RmaRequest['reasonType']
      diagnosisNotes: string
    }): RmaRequest => {
      const maxSeq = rmaRequests.reduce((max, item) => {
        const match = /(\d+)$/.exec(item.rmaNumber)
        const num = match ? Number(match[1]) : 34
        return num > max ? num : max
      }, 34)
      const nextCode = `GAR-2026-${String(maxSeq + 1).padStart(4, '0')}`
      const now = new Date()
      const submittedAt = `Hoy, ${now.toLocaleTimeString('es-VE', {
        hour: '2-digit',
        minute: '2-digit',
      })}`

      const newReq: RmaRequest = {
        id: generateUuidV7(),
        rmaNumber: nextCode,
        invoiceNumber: params.invoiceNumber,
        customerName: params.customerName,
        sku: params.sku,
        productName: params.productName,
        quantity: params.quantity,
        diagnosisNotes: params.diagnosisNotes,
        reasonType: params.reasonType,
        status: 'SOLICITADO',
        submittedAt,
      }

      setRmaRequests((prev) => [newReq, ...prev])
      appendAuditLog(
        'CREACION_GARANTIA',
        `Garantía (${nextCode})`,
        `Factura ${params.invoiceNumber} · ${params.sku} x${params.quantity}`,
      )
      return newReq
    },
    [rmaRequests, appendAuditLog],
  )

  const decideRma = useCallback(
    (
      rmaId: string,
      decision: 'APROBADO_STOCK' | 'APROBADO_CUARENTENA' | 'RECHAZADO',
      options?: {
        compensationType?: 'NOTA_CREDITO' | 'REEMPLAZO_FISICO'
        rejectionReason?: string
      },
    ): string | undefined => {
      const req = rmaRequests.find((r) => r.id === rmaId)
      if (!req) {
        return undefined
      }
      const qty = req.quantity ?? 1
      const compensationType = options?.compensationType ?? 'NOTA_CREDITO'
      const generatedNc =
        decision !== 'RECHAZADO' && compensationType === 'NOTA_CREDITO'
          ? `NC-0000${Math.floor(113 + Math.random() * 800)}`
          : undefined
      const resolvedAt = `Hoy, ${new Date().toLocaleTimeString('es-VE', {
        hour: '2-digit',
        minute: '2-digit',
      })}`

      setRmaRequests((prev) =>
        prev.map((item) =>
          item.id === rmaId
            ? {
                ...item,
                status: decision,
                resolvedAt,
                compensationType:
                  decision !== 'RECHAZADO' ? compensationType : undefined,
                creditNoteNumber: generatedNc,
                rejectionReason: options?.rejectionReason,
              }
            : item,
        ),
      )

      const productPrice =
        products.find((p) => p.sku === req.sku)?.priceUsd ?? '35.00'
      const totalAmountUsd = (Number(productPrice) * qty).toFixed(2)

      if (decision === 'APROBADO_STOCK') {
        const targetRow = stockRows.find((r) => r.sku === req.sku)
        const nextBalance = (targetRow?.physicalTotal ?? 0) + qty
        setStockRows((prev) =>
          prev.map((row) =>
            row.sku === req.sku
              ? { ...row, physicalTotal: row.physicalTotal + qty }
              : row,
          ),
        )
        setKardex((prev) => [
          {
            id: generateUuidV7(),
            sku: req.sku,
            date: 'Ahora mismo',
            type: 'DEVOLUCION',
            quantityDelta: qty,
            resultingBalance: nextBalance,
            referenceDoc: req.rmaNumber,
            userEmail: user?.email ?? 'postventa@karsys.com',
          },
          ...prev,
        ])
        if (compensationType === 'NOTA_CREDITO') {
          setPrefilledCreditNote({
            invoiceNumber: req.invoiceNumber,
            amountUsd: totalAmountUsd,
            reason: `Devolución aprobada a stock (${req.rmaNumber})`,
          })
        }
      } else if (decision === 'APROBADO_CUARENTENA') {
        setStockRows((prev) =>
          prev.map((row) =>
            row.sku === req.sku
              ? {
                  ...row,
                  physicalTotal: row.physicalTotal + qty,
                  damaged: row.damaged + qty,
                }
              : row,
          ),
        )
        setQuarantineItems((prev) => [
          {
            id: generateUuidV7(),
            rmaNumber: req.rmaNumber,
            sku: req.sku,
            productName: req.productName,
            supplierName: 'Por asignar proveedor',
            defectNotes:
              req.diagnosisNotes ??
              'Ingresado por falla técnica desde dictamen de garantía.',
            status: 'EN_CUARENTENA',
          },
          ...prev,
        ])
        if (compensationType === 'NOTA_CREDITO') {
          setPrefilledCreditNote({
            invoiceNumber: req.invoiceNumber,
            amountUsd: totalAmountUsd,
            reason: `Garantía aprobada a cuarentena (${req.rmaNumber})`,
          })
        }
      }

      appendAuditLog(
        'DICTAMEN_GARANTIA',
        `Garantía (${req.rmaNumber})`,
        `${req.sku} -> ${decision}${generatedNc ? ` · ${generatedNc}` : ''}`,
      )
      return generatedNc
    },
    [rmaRequests, products, stockRows, user, appendAuditLog],
  )

  const advanceQuarantineStatus = useCallback(
    (id: string, supplierClaimNumber?: string) => {
      const resolvedAt = `Hoy, ${new Date().toLocaleTimeString('es-VE', {
        hour: '2-digit',
        minute: '2-digit',
      })}`
      setQuarantineItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) {
            return item
          }
          if (item.status === 'EN_CUARENTENA') {
            return {
              ...item,
              status: 'RECLAMO_PROVEEDOR',
              supplierClaimNumber:
                supplierClaimNumber?.trim() ||
                item.supplierClaimNumber ||
                `REC-PROV-${Math.floor(1000 + Math.random() * 8999)}`,
            }
          }
          return {
            ...item,
            status: 'RESUELTO',
            resolvedAt,
          }
        }),
      )
      appendAuditLog(
        'ACTUALIZACION_CUARENTENA',
        `Cuarentena (${id.slice(0, 8)})`,
        supplierClaimNumber
          ? `Reclamo proveedor ${supplierClaimNumber}`
          : 'Actualización de estado en cuarentena',
      )
    },
    [appendAuditLog],
  )

  const addSystemUser = useCallback(
    (fullName: string, email: string, role: InternalRole) => {
      setSystemUsers((prev) => [
        {
          id: generateUuidV7(),
          fullName,
          email,
          role,
          isActive: true,
        },
        ...prev,
      ])
      appendAuditLog(
        'Registro de Operador',
        'Usuarios y Roles',
        `Operador ${fullName} (${email}) registrado`,
      )
    },
    [appendAuditLog],
  )

  const toggleSystemUserActive = useCallback(
    (id: string) => {
      const target = systemUsers.find((u) => u.id === id)
      setSystemUsers((prev) =>
        prev.map((u) => (u.id === id ? { ...u, isActive: !u.isActive } : u)),
      )
      if (target) {
        appendAuditLog(
          'Cambio de Estado de Operador',
          'Usuarios y Roles',
          `${target.email}: ${target.isActive ? 'Activo -> Suspendido' : 'Suspendido -> Activo'}`,
        )
      }
    },
    [systemUsers, appendAuditLog],
  )

  const updateSystemUserRole = useCallback(
    (id: string, role: InternalRole, roleLabel?: string) => {
      const target = systemUsers.find((u) => u.id === id)
      setSystemUsers((prev) =>
        prev.map((u) => (u.id === id ? { ...u, role } : u)),
      )
      if (target) {
        appendAuditLog(
          'Cambio de Rol de Operador',
          'Usuarios y Roles',
          `${target.email} -> ${roleLabel ?? role}`,
        )
      }
    },
    [systemUsers, appendAuditLog],
  )

  const updateSystemParams = useCallback(
    (reservationMinutes: number, minMarginPercent: number) => {
      setSystemParams((prev) => {
        appendAuditLog(
          'Actualización de Parámetros',
          'Parámetros del Negocio',
          `Reserva: ${prev.reservationMinutes}m -> ${reservationMinutes}m · Margen mín: ${prev.minMarginPercent}% -> ${minMarginPercent}%`,
        )
        return { reservationMinutes, minMarginPercent }
      })
    },
    [appendAuditLog],
  )

  const recordAuditEvent = useCallback(
    (action: string, entity: string, diffSummary: string) => {
      appendAuditLog(action, entity, diffSummary)
    },
    [appendAuditLog],
  )

  const registerPosAiAddHandler = useCallback(
    (handler: ((product: CatalogProduct) => void) | null) => {
      posAiAddHandlerRef.current = handler
    },
    [],
  )

  const requestAddAiProductToPos = useCallback((product: CatalogProduct) => {
    posAiAddHandlerRef.current?.(product)
  }, [])

  const simulateOfflineStockClash = useCallback(() => {
    const targetSku = offlinePosQueue[0]?.items[0]?.sku ?? stockRows[0]?.sku
    if (!targetSku) {
      return
    }
    const targetProduct = products.find((p) => p.sku === targetSku)
    const requestedQty = offlinePosQueue[0]?.items[0]?.quantity ?? 1

    setStockRows((prev) =>
      prev.map((row) =>
        row.sku === targetSku
          ? {
              ...row,
              reserved: Math.max(
                row.reserved,
                row.physicalTotal - row.damaged - row.custody,
              ),
            }
          : row,
      ),
    )

    setOrders((prev) => {
      const concurrentOrder: WebOrder = {
        id: '01950000-0002-7000-8000-000000000252',
        orderNumber: 'PED-2026-0152',
        customerName: 'Carlos Mendoza (Tienda Web)',
        channel: 'Web B2C',
        status: 'LISTO_PICKING',
        paymentStatus: 'VERIFIED',
        totalUsd: targetProduct?.priceUsd ?? '38.48',
        reservationMinutesLeft: 180,
        items: [
          {
            sku: targetSku,
            name: targetProduct?.name ?? targetSku,
            quantity: requestedQty,
            location:
              targetProduct?.warehouseLocation ??
              'Almacén A · Pasillo 01 · Estante A · Nivel 1',
            picked: false,
          },
        ],
      }
      const exists = prev.some((o) => o.orderNumber === 'PED-2026-0152')
      return exists
        ? prev.map((o) =>
            o.orderNumber === 'PED-2026-0152' ? concurrentOrder : o,
          )
        : [concurrentOrder, ...prev]
    })

    setLastSyncNotice(
      `Simulación activa: Pedido Web PED-2026-0152 reservó las unidades disponibles de ${targetSku}. Restaura la conexión para revisar el conflicto.`,
    )
  }, [offlinePosQueue, stockRows, products])

  const simulateOfflineRateChange = useCallback(
    (newRate?: number) => {
      const current = Number(bcvRate.rate)
      const computedNext =
        typeof newRate === 'number' && Number.isFinite(newRate) && newRate > 0
          ? newRate.toFixed(4)
          : current < 68.2
            ? '68.2000'
            : (current + 1.25).toFixed(4)
      updateManualBcvRate(computedNext)
      setLastSyncNotice(
        `Simulación activa: tasa BCV en servidor varió a Bs. ${computedNext} / USD. Restaura la conexión para revisar la diferencia de tasa.`,
      )
    },
    [bcvRate.rate, updateManualBcvRate],
  )

  const resolveConflictReleaseWebReservation = useCallback(
    (conflictId: string) => {
      const target = offlineConflicts.find((c) => c.id === conflictId)
      if (!target) {
        return
      }
      setStockRows((prev) =>
        prev.map((row) => {
          const item = target.transaction.items.find((i) => i.sku === row.sku)
          if (!item) {
            return row
          }
          return {
            ...row,
            reserved: Math.max(0, row.reserved - item.quantity),
          }
        }),
      )

      if (target.type === 'BOTH') {
        setOfflineConflicts((prev) =>
          prev.map((c) =>
            c.id === conflictId
              ? { ...c, type: 'RATE', stockIssues: [] }
              : c,
          ),
        )
        appendAuditLog(
          'Liberación de Reserva Web',
          'Punto de Venta',
          `Liberada reserva web para ${conflictId.slice(0, 8)}; pendiente aprobación de tasa BCV`,
        )
        setLastSyncNotice(
          `Reserva web liberada para ${conflictId.slice(0, 8)}. Envía la operación a Finanzas para aprobar la diferencia de tasa BCV.`,
        )
        return
      }

      applyPosTransactionOnline(target.transaction)
      setOfflineConflicts((prev) => prev.filter((c) => c.id !== conflictId))
      appendAuditLog(
        'Resolución de Conflicto Offline',
        'Punto de Venta',
        `Liberada reserva web sin pago y confirmada venta ${conflictId.slice(0, 8)}`,
      )
      setLastSyncNotice(
        `Conflicto resuelto: se liberó la reserva web sin pago y se confirmó la venta (${conflictId.slice(0, 8)}).`,
      )
    },
    [offlineConflicts, applyPosTransactionOnline, appendAuditLog],
  )

  const resolveConflictSubstituteEquivalent = useCallback(
    (conflictId: string, originalSku: string, replacementSku: string) => {
      const target = offlineConflicts.find((c) => c.id === conflictId)
      const replacement = products.find((p) => p.sku === replacementSku)
      if (!target || !replacement) {
        return
      }
      const updatedItems = target.transaction.items.map((item) =>
        item.sku === originalSku
          ? {
              ...item,
              sku: replacement.sku,
              name: replacement.name,
              unitPriceUsd: replacement.priceUsd,
              warehouseLocation: replacement.warehouseLocation,
            }
          : item,
      )
      const recalculatedSubtotal = updatedItems.reduce((acc, item) => {
        const discounted =
          Number(item.unitPriceUsd) * (1 - item.discountPercent / 100)
        return acc + discounted * item.quantity
      }, 0)
      const recalculatedIva = Math.round(recalculatedSubtotal * 0.16 * 100) / 100
      const recalculatedTotal = (
        Math.round((recalculatedSubtotal + recalculatedIva) * 100) / 100
      ).toFixed(2)

      const updatedTx: OfflinePosTransaction = {
        ...target.transaction,
        items: updatedItems,
        subtotalUsd: recalculatedSubtotal.toFixed(2),
        ivaUsd: recalculatedIva.toFixed(2),
        totalUsd: recalculatedTotal,
      }

      if (target.type === 'BOTH') {
        setOfflineConflicts((prev) =>
          prev.map((c) =>
            c.id === conflictId
              ? {
                  ...c,
                  transaction: updatedTx,
                  type: 'RATE',
                  stockIssues: [],
                }
              : c,
          ),
        )
        appendAuditLog(
          'Sustitución por Equivalente',
          'Punto de Venta',
          `${originalSku} -> ${replacementSku} (${recalculatedTotal} USD); pendiente tasa BCV`,
        )
        setLastSyncNotice(
          `Se sustituyó ${originalSku} por ${replacementSku} (Nuevo total: $${recalculatedTotal} USD). Envía a Finanzas para aprobar la tasa BCV.`,
        )
        return
      }

      applyPosTransactionOnline(updatedTx)
      setOfflineConflicts((prev) => prev.filter((c) => c.id !== conflictId))
      appendAuditLog(
        'Sustitución por Equivalente',
        'Punto de Venta',
        `${originalSku} -> ${replacementSku} (${recalculatedTotal} USD) en operación ${conflictId.slice(0, 8)}`,
      )
      setLastSyncNotice(
        `Conflicto resuelto: se sustituyó ${originalSku} por ${replacementSku} y se confirmó la venta por $${recalculatedTotal} USD.`,
      )
    },
    [offlineConflicts, products, applyPosTransactionOnline, appendAuditLog],
  )

  const resolveConflictRequestWarehouseTransfer = useCallback(
    (conflictId: string) => {
      const target = offlineConflicts.find((c) => c.id === conflictId)
      if (!target) {
        return
      }
      setOfflineConflicts((prev) => prev.filter((c) => c.id !== conflictId))
      appendAuditLog(
        'Solicitud de Traslado por Conflicto',
        'Entradas y Salidas',
        `Traslado interno solicitado para operación ${conflictId.slice(0, 8)}`,
      )
      setLastSyncNotice(
        `Solicitud de traslado de almacén registrada para la operación ${conflictId.slice(0, 8)}.`,
      )
    },
    [offlineConflicts, appendAuditLog],
  )

  const resolveConflictConsolidatePhysicalSale = useCallback(
    (conflictId: string) => {
      const target = offlineConflicts.find((c) => c.id === conflictId)
      if (!target) {
        return
      }
      const orderNum = target.conflictingOrderNumber ?? 'PED-2026-0152'
      const affectedSku = target.stockIssues[0]?.sku
      applyPosTransactionOnline(target.transaction)
      setOrders((prev) =>
        prev.map((order) =>
          order.orderNumber === orderNum
            ? {
                ...order,
                status: 'INCIDENCIA_STOCK',
                incidentSku: affectedSku ?? order.items[0]?.sku,
                incidentNote:
                  'Unidad entregada en mostrador durante corte de red — Gestionar reposición, equivalente o nota de crédito al cliente web',
              }
            : order,
        ),
      )
      setOfflineConflicts((prev) => prev.filter((c) => c.id !== conflictId))
      appendAuditLog(
        'Consolidación Venta Presencial',
        'Punto de Venta / Despacho',
        `Consolidada entrega física (${conflictId.slice(0, 8)}); ${orderNum} marcado con Incidencia de Stock`,
      )
      setLastSyncNotice(
        `Venta presencial consolidada y enviada a facturación. El pedido web ${orderNum} fue marcado como "Incidencia de Stock" en Despacho.`,
      )
    },
    [offlineConflicts, applyPosTransactionOnline, appendAuditLog],
  )

  const resolveOrderIncidentWithEquivalent = useCallback(
    (orderId: string, originalSku: string, replacementSku: string) => {
      const targetOrder = orders.find((o) => o.id === orderId)
      const replacement = products.find((p) => p.sku === replacementSku)
      if (!targetOrder || !replacement) {
        return
      }
      const affectedItem = targetOrder.items.find(
        (item) => item.sku === originalSku,
      )
      const qty = affectedItem?.quantity ?? 1

      setStockRows((prev) =>
        prev.map((row) =>
          row.sku === replacementSku
            ? {
                ...row,
                reserved: Math.min(
                  Math.max(0, row.physicalTotal - row.damaged - row.custody),
                  row.reserved + qty,
                ),
              }
            : row,
        ),
      )

      setProducts((prev) =>
        prev.map((p) =>
          p.sku === replacementSku
            ? {
                ...p,
                stockAvailable: Math.max(0, p.stockAvailable - qty),
              }
            : p,
        ),
      )

      setOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) {
            return order
          }
          return {
            ...order,
            status: 'LISTO_PICKING',
            incidentSku: undefined,
            incidentNote: undefined,
            items: order.items.map((item) =>
              item.sku === originalSku
                ? {
                    sku: replacement.sku,
                    name: replacement.name,
                    quantity: item.quantity,
                    location: replacement.warehouseLocation,
                    picked: false,
                  }
                : item,
            ),
          }
        }),
      )

      appendAuditLog(
        'Resolución de Incidencia en Pedido Web',
        targetOrder.orderNumber,
        `Reemplazado ${originalSku} por equivalente ${replacement.sku} (${qty} uds); pedido pasado a Listo para Preparación`,
      )
      setLastSyncNotice(
        `Incidencia resuelta en ${targetOrder.orderNumber}: se asignó el equivalente ${replacement.sku} y el pedido pasó a Listo para Preparación.`,
      )
    },
    [orders, products, appendAuditLog],
  )

  const resolveOrderIncidentWithTransfer = useCallback(
    (orderId: string) => {
      const targetOrder = orders.find((o) => o.id === orderId)
      if (!targetOrder) {
        return
      }
      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? {
                ...order,
                status: 'EN_PREPARACION',
                incidentSku: undefined,
                incidentNote: 'Reposición solicitada a Almacén B',
              }
            : order,
        ),
      )
      appendAuditLog(
        'Traslado Interno por Incidencia',
        targetOrder.orderNumber,
        `Reposición solicitada a Almacén B para ${targetOrder.orderNumber}`,
      )
      setLastSyncNotice(
        `Traslado registrado: ${targetOrder.orderNumber} pasó a En Preparación ("Reposición solicitada a Almacén B").`,
      )
    },
    [orders, appendAuditLog],
  )

  const resolveConflictBcvRate = useCallback(
    (
      conflictId: string,
      mode: 'keep_original_rate' | 'apply_current_rate',
    ) => {
      const target = offlineConflicts.find((c) => c.id === conflictId)
      if (!target) {
        return
      }
      const appliedRate =
        mode === 'keep_original_rate'
          ? target.cachedBcvRate
          : target.currentBcvRate
      const modeLabel =
        mode === 'keep_original_rate'
          ? 'Tasa de contingencia mantenida'
          : 'Actualizada a tasa BCV vigente'

      if (target.type === 'BOTH') {
        setOfflineConflicts((prev) =>
          prev.map((c) =>
            c.id === conflictId
              ? {
                  ...c,
                  type: 'STOCK',
                  cachedBcvRate: appliedRate,
                  currentBcvRate: appliedRate,
                  transaction: {
                    ...c.transaction,
                    cachedBcvRate: appliedRate,
                  },
                }
              : c,
          ),
        )
        appendAuditLog(
          'Resolución Diferencial Tasa BCV',
          'Punto de Venta',
          `${modeLabel} (Bs. ${appliedRate}/USD) en ${conflictId.slice(0, 8)}; pendiente resolver stock`,
        )
        setLastSyncNotice(
          `${modeLabel} (Bs. ${appliedRate} / USD). Resuelve el conflicto de existencias pendiente para consolidar la venta.`,
        )
        return
      }

      applyPosTransactionOnline({
        ...target.transaction,
        cachedBcvRate: appliedRate,
      })
      setOfflineConflicts((prev) => prev.filter((c) => c.id !== conflictId))
      appendAuditLog(
        'Resolución Diferencial Tasa BCV',
        'Punto de Venta',
        `${modeLabel} (Bs. ${appliedRate}/USD) y consolidada operación ${conflictId.slice(0, 8)}`,
      )
      setLastSyncNotice(
        `${modeLabel} (Bs. ${appliedRate} / USD). Operación ${conflictId.slice(0, 8)} consolidada y enviada a facturación.`,
      )
    },
    [offlineConflicts, applyPosTransactionOnline, appendAuditLog],
  )

  const sendConflictToFinanceApproval = useCallback(
    (conflictId: string) => {
      setOfflineConflicts((prev) =>
        prev.map((c) =>
          c.id === conflictId ? { ...c, status: 'PENDING_FINANCE' } : c,
        ),
      )
      appendAuditLog(
        'Envío a Aprobación de Finanzas',
        'Caja y Conciliación',
        `Diferencial de tasa BCV enviado a supervisión (${conflictId.slice(0, 8)})`,
      )
      setLastSyncNotice(
        `Operación ${conflictId.slice(0, 8)} enviada a Caja y Conciliación para aprobación de diferencial de tasa BCV.`,
      )
    },
    [appendAuditLog],
  )

  const approveFinanceRateConflict = useCallback(
    (conflictId: string) => {
      const target = offlineConflicts.find((c) => c.id === conflictId)
      if (!target) {
        return
      }
      applyPosTransactionOnline(target.transaction)
      setOfflineConflicts((prev) => prev.filter((c) => c.id !== conflictId))
      appendAuditLog(
        'Aprobación Diferencial Tasa BCV',
        'Caja y Conciliación',
        `Aprobado diferencial (${target.cachedBcvRate} -> ${target.currentBcvRate}) para ${conflictId.slice(0, 8)}`,
      )
      setLastSyncNotice(
        `Diferencial de tasa BCV aprobado por Finanzas. Operación ${conflictId.slice(0, 8)} lista para facturación.`,
      )
    },
    [offlineConflicts, applyPosTransactionOnline, appendAuditLog],
  )

  const clearLastSyncNotice = useCallback(() => setLastSyncNotice(null), [])
  const clearPrefilledCreditNote = useCallback(
    () => setPrefilledCreditNote(null),
    [],
  )

  const value = useMemo<BackofficeDataContextValue>(
    () => ({
      products,
      orders,
      payments,
      bcvHistory,
      invoices,
      prefilledCreditNote,
      b2bAccounts,
      b2bRequests,
      stockRows,
      kardex,
      purchaseSuggestions,
      purchaseOrders,
      suppliers,
      rmaRequests,
      quarantineItems,
      auditLogs,
      systemUsers,
      systemParams,
      offlinePosQueue,
      offlineConflicts,
      aiDrawerOpen,
      setAiDrawerOpen,
      registerPosAiAddHandler,
      requestAddAiProductToPos,
      dailySalesUsd,
      lastSyncNotice,
      clearLastSyncNotice,
      simulateOfflineStockClash,
      simulateOfflineRateChange,
      resolveConflictReleaseWebReservation,
      resolveConflictSubstituteEquivalent,
      resolveConflictRequestWarehouseTransfer,
      resolveConflictConsolidatePhysicalSale,
      resolveConflictBcvRate,
      resolveOrderIncidentWithEquivalent,
      resolveOrderIncidentWithTransfer,
      sendConflictToFinanceApproval,
      approveFinanceRateConflict,
      upsertProduct,
      approvePayment,
      observePayment,
      updateManualBcvRate,
      submitPosSale,
      toggleOrderItemPicked,
      dispatchOrder,
      toggleInvoiceIgtf,
      emitInvoice,
      emitFiscalNote,
      clearPrefilledCreditNote,
      registerB2bPayment,
      temporaryUnlockB2b,
      decideB2bRequest,
      recordCycleCount,
      recordBatchCycleCount,
      updateSuggestionQty,
      convertSuggestionToPo,
      createPurchaseOrder,
      emitPurchaseOrder,
      addSupplier,
      receivePurchaseOrder,
      transferStock,
      adjustStock,
      createWarrantyRequest,
      decideRma,
      advanceQuarantineStatus,
      addSystemUser,
      toggleSystemUserActive,
      updateSystemUserRole,
      updateSystemParams,
      recordAuditEvent,
    }),
    [
      products,
      orders,
      payments,
      bcvHistory,
      invoices,
      prefilledCreditNote,
      b2bAccounts,
      b2bRequests,
      stockRows,
      kardex,
      purchaseSuggestions,
      purchaseOrders,
      suppliers,
      rmaRequests,
      quarantineItems,
      auditLogs,
      systemUsers,
      systemParams,
      offlinePosQueue,
      offlineConflicts,
      aiDrawerOpen,
      setAiDrawerOpen,
      registerPosAiAddHandler,
      requestAddAiProductToPos,
      dailySalesUsd,
      lastSyncNotice,
      clearLastSyncNotice,
      simulateOfflineStockClash,
      simulateOfflineRateChange,
      resolveConflictReleaseWebReservation,
      resolveConflictSubstituteEquivalent,
      resolveConflictRequestWarehouseTransfer,
      resolveConflictConsolidatePhysicalSale,
      resolveConflictBcvRate,
      resolveOrderIncidentWithEquivalent,
      resolveOrderIncidentWithTransfer,
      sendConflictToFinanceApproval,
      approveFinanceRateConflict,
      upsertProduct,
      approvePayment,
      observePayment,
      updateManualBcvRate,
      submitPosSale,
      toggleOrderItemPicked,
      dispatchOrder,
      toggleInvoiceIgtf,
      emitInvoice,
      emitFiscalNote,
      clearPrefilledCreditNote,
      registerB2bPayment,
      temporaryUnlockB2b,
      decideB2bRequest,
      recordCycleCount,
      recordBatchCycleCount,
      updateSuggestionQty,
      convertSuggestionToPo,
      createPurchaseOrder,
      emitPurchaseOrder,
      addSupplier,
      receivePurchaseOrder,
      transferStock,
      adjustStock,
      createWarrantyRequest,
      decideRma,
      advanceQuarantineStatus,
      addSystemUser,
      toggleSystemUserActive,
      updateSystemUserRole,
      updateSystemParams,
      recordAuditEvent,
    ],
  )

  return (
    <BackofficeDataContext.Provider value={value}>
      {children}
    </BackofficeDataContext.Provider>
  )
}
